import { Configuration, PlaidApi, PlaidEnvironments, Products, CountryCode, TransactionsSyncRequest } from 'plaid';
import { env } from '../config/env';
import { prisma } from '../config/database';
import { logger } from '../config/logger';

export class PlaidService {
  private client: PlaidApi;

  constructor() {
    const config = new Configuration({
      basePath: PlaidEnvironments[env.PLAID_ENV],
      baseOptions: {
        headers: {
          'PLAID-CLIENT-ID': env.PLAID_CLIENT_ID ?? '',
          'PLAID-SECRET': env.PLAID_SECRET ?? '',
        },
      },
    });
    this.client = new PlaidApi(config);
  }

  async createLinkToken(userId: string): Promise<string> {
    const response = await this.client.linkTokenCreate({
      user: { client_user_id: userId },
      client_name: 'Personal Finance App',
      products: [Products.Transactions, Products.Liabilities],
      country_codes: [CountryCode.Us],
      language: 'en',
    });
    return response.data.link_token;
  }

  async exchangeAndSync(
    userId: string,
    publicToken: string,
    institutionId: string,
    institutionName: string,
  ) {
    const { data } = await this.client.itemPublicTokenExchange({ public_token: publicToken });
    const { access_token: accessToken, item_id: itemId } = data;

    const plaidItem = await prisma.plaidItem.create({
      data: { userId, accessToken, itemId, institutionId, institutionName },
    });

    const accountsResp = await this.client.accountsGet({ access_token: accessToken });
    const accounts = await Promise.all(
      accountsResp.data.accounts.map((a) =>
        prisma.account.create({
          data: {
            userId,
            plaidItemId: plaidItem.id,
            plaidAccountId: a.account_id,
            name: a.name,
            officialName: a.official_name ?? undefined,
            type: this._mapAccountType(a.type),
            subtype: a.subtype ?? undefined,
            mask: a.mask ?? undefined,
            institutionName,
            balance: a.balances.current ?? 0,
            availableBalance: a.balances.available ?? undefined,
            currency: a.balances.iso_currency_code ?? 'USD',
          },
        }),
      ),
    );

    await this.syncTransactions(plaidItem.id);
    return accounts;
  }

  async syncTransactions(plaidItemId: string): Promise<void> {
    const plaidItem = await prisma.plaidItem.findUnique({ where: { id: plaidItemId } });
    if (!plaidItem) return;

    const cursorRecord = await prisma.plaidSyncCursor.findFirst({ where: { plaidItemId } });
    let cursor = cursorRecord?.cursor ?? undefined;
    let hasMore = true;

    while (hasMore) {
      const request: TransactionsSyncRequest = {
        access_token: plaidItem.accessToken,
        ...(cursor && { cursor }),
      };

      const { data } = await this.client.transactionsSync(request);
      cursor = data.next_cursor;
      hasMore = data.has_more;

      for (const tx of data.added) {
        const account = await prisma.account.findFirst({
          where: { plaidAccountId: tx.account_id },
        });
        if (!account) continue;

        await prisma.transaction.upsert({
          where: { plaidTransactionId: tx.transaction_id },
          create: {
            userId: plaidItem.userId,
            accountId: account.id,
            plaidTransactionId: tx.transaction_id,
            amount: Math.abs(tx.amount),
            currency: tx.iso_currency_code ?? 'USD',
            date: new Date(tx.date),
            name: tx.name,
            merchantName: tx.merchant_name ?? undefined,
            type: tx.amount < 0 ? 'CREDIT' : 'DEBIT',
            isPending: tx.pending,
          },
          update: {
            isPending: tx.pending,
            amount: Math.abs(tx.amount),
          },
        });
      }

      for (const tx of data.removed) {
        await prisma.transaction.updateMany({
          where: { plaidTransactionId: tx.transaction_id },
          data: { isHidden: true },
        });
      }
    }

    await prisma.plaidSyncCursor.upsert({
      where: { plaidItemId },
      create: { plaidItemId, cursor },
      update: { cursor },
    });

    await prisma.plaidItem.update({
      where: { id: plaidItemId },
      data: { lastSyncedAt: new Date() },
    });
  }

  private _mapAccountType(type: string): 'CHECKING' | 'SAVINGS' | 'CREDIT_CARD' | 'INVESTMENT' | 'LOAN' | 'MORTGAGE' | 'CASH' | 'OTHER' {
    const map: Record<string, 'CHECKING' | 'SAVINGS' | 'CREDIT_CARD' | 'INVESTMENT' | 'LOAN' | 'MORTGAGE' | 'CASH' | 'OTHER'> = {
      depository: 'CHECKING',
      credit: 'CREDIT_CARD',
      loan: 'LOAN',
      investment: 'INVESTMENT',
      mortgage: 'MORTGAGE',
    };
    return map[type] ?? 'OTHER';
  }
}

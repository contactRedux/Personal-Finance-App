package com.financeapp.ui

import androidx.compose.foundation.layout.padding
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.rememberNavController
import com.financeapp.ui.accounts.AccountsScreen
import com.financeapp.ui.analytics.AnalyticsScreen
import com.financeapp.ui.auth.LoginScreen
import com.financeapp.ui.auth.RegisterScreen
import com.financeapp.ui.budget.BudgetScreen
import com.financeapp.ui.dashboard.DashboardScreen
import com.financeapp.ui.settings.SettingsScreen
import com.financeapp.ui.transactions.TransactionsScreen

sealed class Screen(val route: String) {
    object Login : Screen("login")
    object Register : Screen("register")
    object Dashboard : Screen("dashboard")
    object Accounts : Screen("accounts")
    object Transactions : Screen("transactions")
    object Budget : Screen("budget")
    object Analytics : Screen("analytics")
    object Settings : Screen("settings")
}

data class BottomNavItem(val screen: Screen, val label: String, val icon: ImageVector)

val bottomNavItems = listOf(
    BottomNavItem(Screen.Dashboard, "Home", Icons.Default.Home),
    BottomNavItem(Screen.Accounts, "Accounts", Icons.Default.AccountBalance),
    BottomNavItem(Screen.Transactions, "Transactions", Icons.Default.SwapHoriz),
    BottomNavItem(Screen.Budget, "Budget", Icons.Default.BarChart),
    BottomNavItem(Screen.Analytics, "Analytics", Icons.Default.PieChart),
)

@Composable
fun FinanceAppNavigation(isAuthenticated: Boolean) {
    val navController = rememberNavController()

    val startDest = if (isAuthenticated) Screen.Dashboard.route else Screen.Login.route

    Scaffold(
        bottomBar = {
            if (isAuthenticated) {
                val currentRoute by remember {
                    derivedStateOf {
                        navController.currentBackStackEntry?.destination?.route
                    }
                }
                NavigationBar {
                    bottomNavItems.forEach { item ->
                        NavigationBarItem(
                            icon = { Icon(item.icon, contentDescription = item.label) },
                            label = { Text(item.label) },
                            selected = currentRoute == item.screen.route,
                            onClick = {
                                navController.navigate(item.screen.route) {
                                    popUpTo(Screen.Dashboard.route) { saveState = true }
                                    launchSingleTop = true
                                    restoreState = true
                                }
                            },
                        )
                    }
                }
            }
        },
    ) { padding ->
        NavHost(
            navController = navController,
            startDestination = startDest,
            modifier = Modifier.padding(padding),
        ) {
            composable(Screen.Login.route) {
                LoginScreen(onNavigateToRegister = { navController.navigate(Screen.Register.route) })
            }
            composable(Screen.Register.route) {
                RegisterScreen(
                    onNavigateBack = { navController.popBackStack() },
                    onRegistered = { navController.navigate(Screen.Login.route) { popUpTo(0) } },
                )
            }
            composable(Screen.Dashboard.route) {
                DashboardScreen(
                    onNavigateToTransactions = { navController.navigate(Screen.Transactions.route) },
                    onNavigateToAccounts = { navController.navigate(Screen.Accounts.route) },
                )
            }
            composable(Screen.Accounts.route) { AccountsScreen() }
            composable(Screen.Transactions.route) { TransactionsScreen() }
            composable(Screen.Budget.route) { BudgetScreen() }
            composable(Screen.Analytics.route) { AnalyticsScreen() }
            composable(Screen.Settings.route) { SettingsScreen() }
        }
    }
}

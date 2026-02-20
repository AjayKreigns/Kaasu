
// State Management
let transactions = JSON.parse(localStorage.getItem('kaasu_transactions')) || [];
let monthlyBudget = localStorage.getItem('kaasu_budget') || 0;
let currentChart = null;

// DOM Elements
const totalBalanceEl = document.getElementById('totalBalance');
const totalIncomeEl = document.getElementById('totalIncome');
const totalExpenseEl = document.getElementById('totalExpense');
const budgetInput = document.getElementById('monthlyBudget');
const budgetProgress = document.getElementById('budgetProgress');
const budgetAlert = document.getElementById('budgetAlert');
const transactionTableBody = document.getElementById('transactionTableBody');
const transactionForm = document.getElementById('transactionForm');
const sidebar = document.getElementById('sidebar');
const menuToggle = document.getElementById('menuToggle');

// Initialize Budget Input
if (monthlyBudget > 0) {
    budgetInput.value = monthlyBudget;
}

// Format Currency
const formatCurrency = (amount) => {
    return new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: 'USD'
    }).format(amount);
};

// Helper: Get Filtered Transactions based on Date
const getFilteredTransactions = () => {
    const filter = document.getElementById('dateFilter').value;
    const now = new Date();
    const currentMonth = now.getMonth();
    const currentYear = now.getFullYear();

    return transactions.filter(t => {
        const tDate = new Date(t.date);
        const tMonth = tDate.getMonth();
        const tYear = tDate.getFullYear();

        if (filter === 'all') return true;
        if (filter === 'this_month') {
            return tMonth === currentMonth && tYear === currentYear;
        }
        if (filter === 'last_month') {
            const lastMonth = currentMonth === 0 ? 11 : currentMonth - 1;
            const lastMonthYear = currentMonth === 0 ? currentYear - 1 : currentYear;
            return tMonth === lastMonth && tYear === lastMonthYear;
        }
        if (filter === 'last_3_months') {
            const threeMonthsAgo = new Date();
            threeMonthsAgo.setMonth(now.getMonth() - 3);
            return tDate >= threeMonthsAgo;
        }
        return true;
    });
};

// Update Dashboard UI
const updateDashboard = () => {
    const filtered = getFilteredTransactions();

    // Calculate Totals
    const income = filtered
        .filter(t => t.type === 'income')
        .reduce((sum, t) => sum + t.amount, 0);

    const expense = filtered
        .filter(t => t.type === 'expense')
        .reduce((sum, t) => sum + t.amount, 0);

    const balance = income - expense;

    totalBalanceEl.textContent = formatCurrency(balance);
    totalIncomeEl.textContent = formatCurrency(income);
    totalExpenseEl.textContent = formatCurrency(expense);

    // Update Budget Progress
    if (monthlyBudget > 0) {
        const percentage = Math.min((expense / monthlyBudget) * 100, 100);
        budgetProgress.style.width = `${percentage}%`;

        if (expense > monthlyBudget) {
            budgetProgress.style.backgroundColor = 'var(--color-danger)';
            budgetAlert.style.display = 'block';
        } else {
            budgetProgress.style.backgroundColor = 'var(--color-accent)';
            budgetAlert.style.display = 'none';
        }
    } else {
        budgetProgress.style.width = '0%';
        budgetAlert.style.display = 'none';
    }

    renderChart(filtered);
    renderTable(null, filtered);
};

// Update Budget Limit
window.updateBudget = () => {
    monthlyBudget = parseFloat(budgetInput.value) || 0;
    localStorage.setItem('kaasu_budget', monthlyBudget);
    updateDashboard();
};

// Render Chart (using Chart.js)
const renderChart = (dataToRender = transactions) => {
    const ctx = document.getElementById('spendingChart').getContext('2d');

    // Aggregate by Category
    const expenses = dataToRender.filter(t => t.type === 'expense');
    const expensesByCategory = {};

    expenses.forEach(t => {
        // Use provided category or fallback to 'Other'
        const cat = t.category || 'Other';
        expensesByCategory[cat] = (expensesByCategory[cat] || 0) + t.amount;
    });

    const labels = Object.keys(expensesByCategory);
    const data = Object.values(expensesByCategory);

    // Professional Color Mapping
    const categoryColors = {
        'Food & Dining': '#F59E0B',    // Amber
        'Transportation': '#3B82F6',   // Blue
        'Housing': '#6366F1',          // Indigo
        'Utilities': '#0EA5E9',        // Sky
        'Entertainment': '#8B5CF6',    // Violet
        'Healthcare': '#EC4899',       // Pink
        'Shopping': '#F43F5E',         // Rose
        'Personal': '#14B8A6',         // Teal
        'Education': '#10B981',        // Emerald
        'Other': '#64748B'             // Slate
    };

    const backgroundColors = labels.map(label => categoryColors[label] || '#94A3B8');

    if (currentChart) {
        currentChart.destroy();
    }

    currentChart = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: labels.length ? labels : ['No Data'],
            datasets: [{
                label: 'Spending',
                data: data.length ? data : [1], // Placeholder if empty
                backgroundColor: data.length ? backgroundColors : ['#e2e8f0'],
                borderWidth: 0,
                hoverOffset: 4
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    position: 'right',
                    labels: {
                        usePointStyle: true,
                        boxWidth: 8,
                        padding: 15,
                        font: {
                            family: "'Inter', sans-serif",
                            size: 11
                        }
                    }
                },
                tooltip: {
                    callbacks: {
                        label: function (context) {
                            let label = context.label || '';
                            if (label) {
                                label += ': ';
                            }
                            if (context.parsed !== null) {
                                label += formatCurrency(context.parsed);
                            }
                            return label;
                        }
                    }
                }
            },
            cutout: '70%',
            onClick: (e, activeElements) => {
                if (activeElements.length > 0) {
                    const index = activeElements[0].index;
                    const category = labels[index];
                    filterByCategory(category);
                } else {
                    // Click outside to clear filter
                    filterByCategory(null);
                }
            }
        }
    });
};

// Filter Transactions by Category
const filterByCategory = (category) => {
    const listHeader = document.querySelector('#transactions h2');
    const miniListHeader = document.querySelector('.chart-card:nth-child(2) h3');

    if (category) {
        // Show filtered view
        renderTable(category);
        listHeader.innerHTML = `Transactions: <span style="color: var(--color-accent)">${category}</span> <button onclick="filterByCategory(null)" style="font-size: 0.8rem; padding: 2px 6px; margin-left: 10px; cursor: pointer;">Clear</button>`;
        miniListHeader.textContent = `Recent (${category})`;

        // Ensure transactions section is visible if not already
        showSection('transactions');
    } else {
        // Show all
        renderTable(null);
        listHeader.textContent = 'All Transactions';
        miniListHeader.textContent = 'Recent History';
    }
};

// Render Table
const renderTable = (filterCategory = null, dataToRender = transactions) => {
    transactionTableBody.innerHTML = '';

    // Sort by date desc
    let sorted = [...dataToRender].sort((a, b) => new Date(b.date) - new Date(a.date));

    // Apply Filter if present
    if (filterCategory) {
        sorted = sorted.filter(t => t.category === filterCategory);
    }

    if (sorted.length === 0) {
        transactionTableBody.innerHTML = '<tr><td colspan="5" style="text-align: center; color: #94a3b8; padding: 2rem;">No visible transactions found.</td></tr>';
        // Don't return here so we can still allow clearing filter
    }

    // Sort original 'recent' from global transactions for the dashboard mini-list to always show latest
    // OR should mini-list also respect the date filter? 
    // Usually mini-list is "Recent" regardless of filter, but consistency is good.
    // Let's make mini-list respect the filter too for now.

    sorted.forEach((t, index) => {
        // Need to find the original index for delete to work correctly if we filter?
        // Actually deleteTransaction uses index of global array. 
        // If we filter, the index here (0, 1, 2) won't match global.
        // We need to store original index or find it.
        // Since we don't have IDs, we might have issues if duplicates exist.
        // For now, let's use `transactions.indexOf(t)`.
        const originalIndex = transactions.indexOf(t);

        const row = document.createElement('tr');
        row.innerHTML = `
            <td>${t.date}</td>
            <td>${t.description}</td>
            <td><span style="background: #f1f5f9; padding: 2px 8px; border-radius: 4px; font-size: 0.8em; color: #475569;">${t.category || (t.type === 'income' ? 'Income' : 'Other')}</span></td>
            <td class="${t.type === 'income' ? 'amount-income' : 'amount-expense'}">
                ${t.type === 'expense' ? '-' : '+'}${formatCurrency(t.amount)}
            </td>
            <td>
                <button onclick="editTransaction(${originalIndex})" style="color: var(--color-accent); background: none; border: none; cursor: pointer; margin-right: 0.5rem;">
                    <i data-lucide="edit-3" style="width: 16px; height: 16px;"></i>
                </button>
                <button onclick="deleteTransaction(${originalIndex})" style="color: #ef4444; background: none; border: none; cursor: pointer;">
                    <i data-lucide="trash-2" style="width: 16px; height: 16px;"></i>
                </button>
            </td>
        `;
        transactionTableBody.appendChild(row);
    });

    // Re-init icons for new elements
    if (window.lucide) lucide.createIcons();

    // Update Mini Transaction List (Dashboard)
    const miniList = document.getElementById('miniTransactionList');
    miniList.innerHTML = '';

    // For mini list, we usually show recent of the filtered view
    const recent = sorted.slice(0, 3);
    if (recent.length === 0) {
        miniList.innerHTML = '<p style="color: var(--color-text-muted); font-size: 0.9rem; margin-top: 1rem;">No filtered transactions.</p>';
    } else {
        recent.forEach(t => {
            const item = document.createElement('div');
            item.style.display = 'flex';
            item.style.justifyContent = 'space-between';
            item.style.alignItems = 'center';
            item.style.padding = '0.75rem 0';
            item.style.borderBottom = '1px solid #f1f5f9';

            item.innerHTML = `
                <div>
                    <div style="font-weight: 500; font-size: 0.9rem;">${t.description}</div>
                    <div style="font-size: 0.75rem; color: #94a3b8;">${t.date} • ${t.category || t.type}</div>
                </div>
                <div style="font-weight: 600; color: ${t.type === 'income' ? '#10b981' : '#ef4444'};">
                    ${t.type === 'expense' ? '-' : '+'}${formatCurrency(t.amount)}
                </div>
            `;
            miniList.appendChild(item);
        });
    }
};

// Edit Transaction
window.editTransaction = (index) => {
    const t = transactions[index];
    document.getElementById('editIndex').value = index;
    document.getElementById('type').value = t.type;
    document.getElementById('amount').value = t.amount;
    document.getElementById('description').value = t.description;
    document.getElementById('date').value = t.date;

    toggleCategoryField();
    if (t.category) {
        document.getElementById('category').value = t.category;
    }

    // Change Button Text
    document.querySelector('#transactionForm button[type="submit"]').textContent = 'Update Transaction';
    document.querySelector('#add-expense h2').textContent = 'Edit Transaction';

    showSection('add-expense');
};

// Export to CSV
window.exportToCSV = () => {
    // Export current filtered view or all? Usually all is better for backup. 
    // Let's export ALL transactions to be safe.

    if (transactions.length === 0) {
        alert('No transactions to export.');
        return;
    }

    let csvContent = "data:text/csv;charset=utf-8,";
    csvContent += "Date,Description,Type,Category,Amount\n";

    transactions.forEach(t => {
        const row = [
            t.date,
            `"${t.description}"`, // Quote description to handle commas
            t.type,
            t.category || '',
            t.amount
        ].join(",");
        csvContent += row + "\n";
    });

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `kaasu_export_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
};

// Export to PDF
window.exportToPDF = () => {
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF();

    // Branding
    doc.setFont("helvetica", "bold");
    doc.setFontSize(22);
    doc.setTextColor(30, 41, 59);
    doc.text("KAASU", 20, 20);

    doc.setFontSize(9);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(148, 163, 184);
    doc.text("by AK", 20, 27);

    doc.setFontSize(11);
    doc.setTextColor(80);
    doc.text("Expense Report", 20, 37);

    // Date formatted as DD/MM/YYYY
    const now = new Date();
    const formattedDate = `${String(now.getDate()).padStart(2, '0')}/${String(now.getMonth() + 1).padStart(2, '0')}/${now.getFullYear()}`;
    doc.setFontSize(9);
    doc.setTextColor(120);
    doc.text(`Generated on: ${formattedDate}`, 20, 44);

    // Summary Statistics
    const filtered = getFilteredTransactions();
    const income = filtered.filter(t => t.type === 'income').reduce((sum, t) => sum + t.amount, 0);
    const expense = filtered.filter(t => t.type === 'expense').reduce((sum, t) => sum + t.amount, 0);
    const balance = income - expense;

    // Summary box — labels at x=122, values right-aligned at x=198
    doc.setFillColor(241, 245, 249);
    doc.rect(112, 10, 88, 40, 'F'); // wider box: 112 to 200

    doc.setFontSize(9.5);
    doc.setFont("helvetica", "normal");

    doc.setTextColor(70);
    doc.text("Total Income:", 117, 22);
    doc.setTextColor(16, 185, 129);
    doc.text(formatCurrency(income), 198, 22, { align: 'right' });

    doc.setTextColor(70);
    doc.text("Total Expense:", 117, 31);
    doc.setTextColor(239, 68, 68);
    doc.text(formatCurrency(expense), 198, 31, { align: 'right' });

    doc.setTextColor(70);
    doc.text("Balance:", 117, 40);
    doc.setTextColor(30, 41, 59);
    doc.setFont("helvetica", "bold");
    doc.text(formatCurrency(balance), 198, 40, { align: 'right' });
    doc.setFont("helvetica", "normal");

    // Filter Info
    const dateFilter = document.getElementById('dateFilter');
    const filterText = dateFilter.options[dateFilter.selectedIndex].text;
    doc.setFontSize(10);
    doc.setTextColor(70);
    doc.text(`Period: ${filterText}`, 20, 53);

    // Table Data
    const tableData = filtered.map(t => [
        t.date,
        t.description,
        t.category || (t.type === 'income' ? 'Income' : 'Other'),
        t.type.toUpperCase(),
        formatCurrency(t.amount)
    ]);

    // Render Table
    doc.autoTable({
        startY: 60,
        head: [['Date', 'Description', 'Category', 'Type', 'Amount']],
        body: tableData,
        theme: 'striped',
        headStyles: { fillColor: [30, 41, 59] },
        alternateRowStyles: { fillColor: [248, 250, 252] },
        styles: { fontSize: 10, cellPadding: 3 },
        columnStyles: {
            4: { halign: 'right' } // Amount column
        }
    });

    doc.save(`kaasu_report_${new Date().toISOString().split('T')[0]}.pdf`);
};

// Add/Update Transaction
transactionForm.addEventListener('submit', (e) => {
    e.preventDefault();

    const type = document.getElementById('type').value;
    const amount = parseFloat(document.getElementById('amount').value);
    const description = document.getElementById('description').value;
    const date = document.getElementById('date').value;
    const editIndex = parseInt(document.getElementById('editIndex').value);

    // Get category if available
    const categoryEl = document.getElementById('category');
    // If type is income, force 'Salary' (or just use type as category for now to be simple)
    // If type is expense, use selected category
    let category = 'Other';

    if (type === 'income') {
        category = 'Salary'; // Default for income
    } else if (categoryEl) {
        category = categoryEl.value;
    }

    const transactionData = {
        type,
        amount,
        description,
        date,
        category
    };

    if (editIndex >= 0) {
        // Update existing
        transactions[editIndex] = transactionData;
        alert('Transaction Updated!');
    } else {
        // Add new
        transactions.push(transactionData);
        alert('Transaction Added!');
    }

    localStorage.setItem('kaasu_transactions', JSON.stringify(transactions));

    // Reset Form
    transactionForm.reset();
    document.getElementById('editIndex').value = "-1";
    document.querySelector('#transactionForm button[type="submit"]').textContent = 'Save Transaction';
    document.querySelector('#add-expense h2').textContent = 'Add Transaction';

    // Reset date to today
    document.getElementById('date').valueAsDate = new Date();

    showSection('dashboard');
    updateDashboard();
});

// Delete Transaction
window.deleteTransaction = (index) => {
    if (confirm('Are you sure you want to delete this transaction?')) {
        transactions.splice(index, 1);
        localStorage.setItem('kaasu_transactions', JSON.stringify(transactions));
        updateDashboard();
    }
};

// Navigation Logic
window.showSection = (sectionId) => {
    // Hide all sections
    document.querySelectorAll('.view-section').forEach(el => el.style.display = 'none');
    // Show target
    document.getElementById(sectionId).style.display = 'block';

    // Update Page Title
    const titles = {
        'dashboard': 'Overview',
        'transactions': 'All Transactions',
        'add-expense': 'Add New Transaction',
        'settings': 'Settings'
    };
    document.getElementById('pageTitle').textContent = titles[sectionId];

    // Close sidebar on mobile if open
    if (window.innerWidth <= 768) {
        sidebar.classList.remove('active');
    }

    // Update Active Link state
    document.querySelectorAll('.nav-item a').forEach(a => {
        a.classList.remove('active');
        if (a.getAttribute('onclick').includes(sectionId)) {
            a.classList.add('active');
        }
    });

    if (sectionId === 'dashboard') {
        renderChart(); // Re-render chart to ensure size is correct
    }
};

// Mobile Menu Toggle
menuToggle.addEventListener('click', () => {
    sidebar.classList.toggle('active');
});

// Data Migration (Fix missing categories for existing data)
const migrateData = () => {
    let changed = false;
    transactions.forEach(t => {
        if (!t.category) {
            if (t.type === 'income') {
                t.category = 'Salary';
            } else {
                // Simple keyword matching
                const desc = t.description.toLowerCase();
                if (desc.includes('rent') || desc.includes('house')) t.category = 'Housing';
                else if (desc.includes('food') || desc.includes('grocer') || desc.includes('dinner')) t.category = 'Food & Dining';
                else if (desc.includes('gas') || desc.includes('fuel') || desc.includes('transport') || desc.includes('uber')) t.category = 'Transportation';
                else if (desc.includes('health') || desc.includes('doctor') || desc.includes('medi')) t.category = 'Healthcare';
                else if (desc.includes('shop') || desc.includes('clothes')) t.category = 'Shopping';
                else if (desc.includes('util') || desc.includes('bill') || desc.includes('internet')) t.category = 'Utilities';
                else t.category = 'Other';
            }
            changed = true;
        }
    });

    if (changed) {
        localStorage.setItem('kaasu_transactions', JSON.stringify(transactions));
    }
};

// Toggle Category Field
window.toggleCategoryField = () => {
    const type = document.getElementById('type').value;
    const categoryField = document.getElementById('categoryField');
    if (type === 'income') {
        categoryField.style.display = 'none';
        // Auto-select 'Salary' or similar for Income if needed, 
        // but we handle it in submit logic now.
    } else {
        categoryField.style.display = 'block';
    }
};

// Initialize
migrateData(); // Run migration once
updateDashboard();
toggleCategoryField(); // Set initial state
// Set default date to today
document.getElementById('date').valueAsDate = new Date();

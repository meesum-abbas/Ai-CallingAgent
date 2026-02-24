// Auto-refresh every 5 seconds
let autoRefreshInterval;

function startAutoRefresh() {
  autoRefreshInterval = setInterval(() => {
    const currentFilter = new URLSearchParams(window.location.search).get('status');
    fetchOrders(currentFilter);
  }, 5000);
}

async function fetchOrders(status) {
  try {
    const url = status ? `/admin/api/orders?status=${status}` : '/admin/api/orders';
    const response = await fetch(url);
    const data = await response.json();

    // Update orders without full page reload
    // For simplicity, we'll just reload the page
    // In production, you'd update the DOM directly
  } catch (error) {
    console.error('Error fetching orders:', error);
  }
}

// Handle status change
document.querySelectorAll('.status-select').forEach(select => {
  select.addEventListener('change', async (e) => {
    const orderId = e.target.dataset.orderId;
    const newStatus = e.target.value;

    try {
      const response = await fetch(`/admin/orders/${orderId}/status`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ status: newStatus })
      });

      if (response.ok) {
        // Show success feedback
        e.target.style.borderColor = '#4caf50';
        setTimeout(() => {
          e.target.style.borderColor = '#e0e0e0';
        }, 1000);

        // Reload page after short delay
        setTimeout(() => {
          window.location.reload();
        }, 1500);
      } else {
        alert('Failed to update order status');
      }
    } catch (error) {
      console.error('Error updating status:', error);
      alert('Error updating order status');
    }
  });
});

// Start auto-refresh
startAutoRefresh();

// Stop auto-refresh when page is hidden
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    clearInterval(autoRefreshInterval);
  } else {
    startAutoRefresh();
  }
});

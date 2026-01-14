class PaymentGateway {
  constructor(options) {
    this.options = options;
  }

  open() {
    const modal = document.createElement('div');
    modal.id = 'payment-gateway-modal';
    modal.setAttribute('data-test-id', 'payment-modal'); // Required
    
    modal.innerHTML = `
      <div style="position:fixed;top:0;left:0;width:100%;height:100%;background:rgba(0,0,0,0.5);display:flex;justify-content:center;align-items:center;z-index:9999;">
        <div style="background:white;border-radius:12px;width:400px;height:500px;position:relative;">
          <iframe 
            data-test-id="payment-iframe" 
            src="http://localhost:8080/checkout.html?amount=${this.options.amount}" 
            style="width:100%;height:100%;border:none;border-radius:12px;">
          </iframe>
          <button data-test-id="close-modal-button" style="position:absolute;top:10px;right:10px;cursor:pointer;" onclick="this.closest('#payment-gateway-modal').remove()">×</button>
        </div>
      </div>
    `;
    document.body.appendChild(modal);

    window.addEventListener('message', (event) => {
      if (event.data.status === 'success') {
        if (this.options.onSuccess) this.options.onSuccess(event.data);
        modal.remove();
      }
    }, { once: true });
  }
}
window.PaymentGateway = PaymentGateway;
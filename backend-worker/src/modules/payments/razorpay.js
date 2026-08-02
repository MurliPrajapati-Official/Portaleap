export class RazorpayService {
    keyId;
    keySecret;
    constructor(keyId, keySecret) {
        this.keyId = keyId;
        this.keySecret = keySecret;
    }
    getAuthHeader() {
        const credentials = `${this.keyId}:${this.keySecret}`;
        // Encoding credentials in base64
        const encoded = btoa(credentials);
        return `Basic ${encoded}`;
    }
    async createOrder(options) {
        const url = 'https://api.razorpay.com/v1/orders';
        const payload = {
            amount: options.amount,
            currency: options.currency || 'INR',
            receipt: options.receipt || `receipt_${Date.now()}`,
            notes: options.notes || {}
        };
        const response = await fetch(url, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': this.getAuthHeader()
            },
            body: JSON.stringify(payload)
        });
        if (!response.ok) {
            const errorText = await response.text();
            throw new Error(`Razorpay Order Creation Failed (HTTP ${response.status}): ${errorText}`);
        }
        return await response.json();
    }
    static async verifyPaymentSignature(orderId, paymentId, signature, secret) {
        const body = `${orderId}|${paymentId}`;
        const encoder = new TextEncoder();
        const keyData = encoder.encode(secret);
        const msgData = encoder.encode(body);
        const cryptoKey = await crypto.subtle.importKey('raw', keyData, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
        const signatureBuffer = await crypto.subtle.sign('HMAC', cryptoKey, msgData);
        const hashArray = Array.from(new Uint8Array(signatureBuffer));
        const expectedSignature = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
        return expectedSignature === signature;
    }
    static async verifyWebhookSignature(rawBody, signature, secret) {
        const encoder = new TextEncoder();
        const keyData = encoder.encode(secret);
        const msgData = encoder.encode(rawBody);
        const cryptoKey = await crypto.subtle.importKey('raw', keyData, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
        const signatureBuffer = await crypto.subtle.sign('HMAC', cryptoKey, msgData);
        const hashArray = Array.from(new Uint8Array(signatureBuffer));
        const expectedSignature = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
        return expectedSignature === signature;
    }
}

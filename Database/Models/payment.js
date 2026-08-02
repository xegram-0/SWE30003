export const InvoiceStatus = Object.freeze(
    {
        UNPAID = "UNPAID",
        PAID = "PAID",
        VOID = "VOID"
    }
);
class Payment {
    #paymentId;

    constructor(order, amount, strategy) {
        this.#paymentId = randomUUID();
        this.order = order;
        this.amount = amount;
        this.strategy = strategy;

        this.status = PaymentStatus.PENDING;
        this.createdAt = Date.now();
    }

    process() {
        return this.strategy.pay(this.amount);
    }
}
export class PaymentStrategy {
    // runtime polymorphsm
    pay(invoice) {
        throw new Error("Unknow payment type");
    }
} //i hate js
export class Receipt {
//factory pattern 
    static createReceipt(invoice) {
        if(invoice.status != InvoiceStatus.PAID){
            throw new Error("Cannot generate receipt for current status invoice");
        }
        return new Receipt(invoice);
    }
// receipt simplify to be separate from invoice 
    constructor(invoice) {
        this.invoice = invoice;
        this.amount = invoice.amount;
        this.paidAt = Date.now();
    }
}

export class Invoice {
// multi invoice -> multi order structure
    constructor(order) {
        this.order = order;
        this.status = InvoiceStatus.UNPAID;
        this.amount = order.amount;
    }

    pay(strategy) {
        if(this.status == InvoiceStatus.PAID){
            console.log('operation already perform');
            return false;
        }
        strategy.pay(this);
        this.status = InvoiceStatus.PAID;
        return true;
    }
}
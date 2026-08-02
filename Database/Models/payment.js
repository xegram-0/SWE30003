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
    pay(amount) {
        throw new Error("Unknow payment type");
    }
} //i hate js

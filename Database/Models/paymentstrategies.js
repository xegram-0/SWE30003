import { PaymentStrategy , Invoice } from "./payment.js";

export class CardPaymentStrategy extends PaymentStrategy {

    pay(invoice) {
        console.log(`Paid ${invoice.order.amount} by card.`);
        return true;
    }

}

export class CashPaymentStrategy extends PaymentStrategy {

    pay(invoice) {
        console.log(`Paid ${invoice.order.amount} by cash.`);
        return true;
    }

}
import { PaymentStrategy } from "./PaymentStrategy.js";

export class CardPaymentStrategy extends PaymentStrategy {

    pay(amount) {
        console.log(`Paid ${amount} by card.`);
        return true;
    }

}

export class CashPaymentStrategy extends PaymentStrategy {

    pay(amount) {
        console.log(`Paid ${amount} by cash.`);
        return true;
    }

}
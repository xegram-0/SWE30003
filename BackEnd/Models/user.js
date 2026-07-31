import { randomUUID } from "node:crypto";
import { Order , OrderStatus , Shipment } from "./order.js"
export const DriverStatus = Object.freeze({
    AVAILABLE: "AVAILABLE",
    BUSY: "BUSY",
});
export class Account{
    static createIdenity({name,password,email}){
        return new User(name,password,email);
    }
    constructor(name,password,email){
        this.#uuid = User.generateUUID();
        this.name = name;
        this.#password = password;
        this.#email = email;
    }
}
// access field should be customer.idenity.id as customer aggregate from Account same for StaffAccount
class Customer{
    static create({name,password,email}){
        const idenity = Account.createIdenity({name,password,email});
        return new Customer(idenity);
    }
    placeorder(description){
        return Order.create(this,description);
    }
    constructor(idenity){
        this.idenity = idenity; 
    }
}
class StaffAccount{
    static create({name,password,email}){
        const idenity = Account.createIdenity({name,password,email});
        return new StaffAccount(idenity);
    }
    constructor(idenity){
        this.idenity = idenity; 
    }
}
export class Manager extends StaffAccount{
    ApproveOrder(order){
        order.UpdateOrderStatus(OrderStatus.CONFIRMED);
    }
    CancleOrder(order){
        order.UpdateOrderStatus(OrderStatus.CANCELLED);
    }
    UpdateShipmentStatus(shipment,status){
        shipment.UpdateShipmentStatus(status);
    }
    ChangeDestination(shipment,destination){
        shipment.ChangeDestination(destination);
    }
}

export class Driver extends StaffAccount {
    UpdateDriverStatus(status) {
        this.status = status;
    }
    constructor(name, email, password, licenseNumber) {
        super(name, email, password);
        this.status = DriverStatus.AVAILABLE;
        this.licenseNumber = licenseNumber;
    }
}
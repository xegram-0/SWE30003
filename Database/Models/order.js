import { randomUUID } from "node:crypto";
export const OrderStatus = Object.freeze({
    PENDING: "PENDING",
    CONFIRMED: "CONFIRMED",
    SHIPPED: "SHIPPED",
    COMPLETED: "COMPLETED",
    CANCELLED: "CANCELLED"
});
export const Branches = Object.freeze({
    DEFAULT: "None",
    A: "A",
    B: "B",
    C: "C" 
})
export class Order{
    #orderId
    static createOrder(customer,description,amount){
        return new Order(customer,description,amount);
    }
    UpdateOrderStatus(status) {
        this.status = status;
    }
    // order own amount rest pass amount around 
    constructor(description,customer,amount){
        this.#orderId = randomUUID();
        this.createdAt = Date.now();
        this.status = OrderStatus.PENDING;
        this.description = description;
        this.customer = customer;
        this.amount = amount;
    }
}
export class Shipment{
    #shipmentid
    AssignDriver(driver) {
        this.driver = driver;
    }

    AssignVehicle(vehicle) {
        this.vehicle = vehicle;
    }

    UpdateShipmentStatus(status,order) {
        this.status = status;
    }
    ChangeDestination(destination){
        this.destination = destination;
    }
    constructor(destination, order ){
        this.#shipmentid = randomUUID();
        this.origin = Branches.DEFAULT;
        this.status = OrderStatus.PENDING; //default state when created waiting for assign 
        this.destination = destination;
        this.driver = null;
        this.vehicle = null;
        this.order = order;
    }
}

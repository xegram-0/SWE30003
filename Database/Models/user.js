import { randomUUID } from "node:crypto";
import { Order , OrderStatus , Shipment } from "./order.js"
export const DriverStatus = Object.freeze({
    AVAILABLE: "AVAILABLE",
    BUSY: "BUSY",
});
export class Account{
    static createIdenity({name,password,email,phone}){
        return new Account(name,password,email,phone);
    }
    updatePassword(password){
        this.#password = password;
    }
    updateEmail(email){
        this.#email = email;
    }
    updateName(name){
        this.name = name;
    }
    updatePhone(phone){
        this.#phone = phone;
    }
    constructor(name,password,email,phone){
        this.#uuid = User.generateUUID();
        this.name = name;
        this.#phone = phone;
        this.#password = password;
        this.#email = email;
    }
}
// access field should be customer.idenity.id as customer aggregate from Account same for StaffAccount
class Customer{
    static create({name,password,email,phone}){
        const idenity = Account.createIdenity({name,password,email,phone});
        return new Customer(idenity);
    }
    placeorder(description,amount){
        return Order.create(this,description,amount);
    }
    makepayment(invoice,strategy){
        if(invoice.order.status != OrderStatus.CONFIRMED){
            console.log('Cannot perform payment');
            return false;
        }
        invoice.pay(strategy);
    }
    constructor(idenity){
        this.idenity = idenity; 
    }
}
class StaffAccount{
    static create({name,password,email}){
        const idenity = Account.createIdenity({name,password,email});
        return new this(idenity); // this could make Manager.create() 
    }
    constructor(idenity){
        this.idenity = idenity; 
    }
}
export class Manager extends StaffAccount{
    constructor(idenity) {
        super(idenity);
    }
    //approve user suggest order
    ApproveOrder(order){
        order.UpdateOrderStatus(OrderStatus.CONFIRMED);
    }
    //cancel order and shipment
    CancleOrder(order,shipment){
        order.UpdateOrderStatus(OrderStatus.CANCELLED);
        shipment.UpdateDriverStatus(OrderStatus.CANCELLED);
    }
    //change shipment status
    UpdateShipmentStatus(shipment,status){
        shipment.UpdateShipmentStatus(status);
    }
    //change shipment destination
    ChangeDestination(shipment,destination){
        shipment.ChangeDestination(destination);
    }
    //assign available driver
    assignDriver(shipment,driver){
        if(driver.status !== DriverStatus.AVAILABLE){
            return false;
        }
        shipment.AssignDriver(driver);
        driver.UpdateDriverStatus(DriverStatus.BUSY);

        return true;
    }
    // assign available vehicle
    assignVehicle(shipment, vehicle) {

        if (vehicle.status !== VehicleStatus.AVAILABLE)
            return false;

        shipment.AssignVehicle(vehicle);
        vehicle.UpdateVehicleStatus(VehicleStatus.IN_USE);

        return true;
    }
    // free driver
    releaseDriver(Driver){
        driver.UpdateDriverStatus(DriverStatus.AVAILABLE);
    }
    // free vehicle
    releaseVehicle(vehicle){
        vehicle.UpdateVehicleStatus(VehicleStatus.AVAILABLE);
    }
    // release all idenity the shipment hold
    cancelShipment(shipment) {
    
        if (shipment.driver)
            this.releaseDriver(shipment.driver);
    
        if (shipment.vehicle)
            this.releaseVehicle(shipment.vehicle);
    
        shipment.updateStatus(
            ShipmentStatus.CANCELLED
        );
    }
}

export class Driver extends StaffAccount {
    UpdateDriverStatus(status) {
        this.status = status;
    }
    constructor(idenity, licenseNumber) {
        super(idenity);
        this.status = DriverStatus.AVAILABLE;
        this.licenseNumber = licenseNumber;
    }
}
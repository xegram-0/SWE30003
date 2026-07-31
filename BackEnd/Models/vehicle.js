import { randomUUID } from "node:crypto";
import { Driver, DriverStatus } from "./user.js"
export const VehicleType = Object.freeze({
    VAN: "VAN",
    TRUCK: "TRUCK",
    MOTORBIKE: "MOTORBIKE"
});
export const VehicleStatus = Object.freeze({
    AVAILABLE: "AVAILABLE",
    IN_USE: "In_Used",
})
export class Vehicle {
    AssignVehicle(type){
        this.type = type;
    }
    UpdateVehicleStatus(status){
        this.status = status;
    }
    constructor(type, plateNumber) {
        this.id = randomUUID();
        this.status = VehicleStatus.AVAILABLE;
        this.type = type;
        this.plateNumber = plateNumber;
    }
}
// Note: add operation to load driver and vehicle db credential later
export class FleetManager{
    addDriver(driver) {
        this.drivers.push(driver);
    }
    addVehicle(vehicle) {
        this.vehicles.push(vehicle);
    }
    assignDriver(shipment) {
        //via find look up any driver status available
        const driver = this.drivers.find(
            d => d.status === DriverStatus.AVAILABLE
        );

        if (!driver) {
            return false;
        }

        shipment.AssignDriver(driver);
        driver.UpdateDriverStatus(DriverStatus.BUSY);

        return true;
    }
    assignVehicle(shipment,type){
        const vehicle = this.vehicles.find(
            v => v.VehicleStatus === VehicleStatus.AVAILABLE && v.VehicleType == type
        );
        if (!vehicle){
            return false;
        }
        shipment.AssignVehicle(vehicle);
        vehicle(VehicleStatus.IN_USE);
        return true;
    }
    releaseDriver(Driver){
        driver.UpdateDriverStatus(DriverStatus.AVAILABLE);
    }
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
    constructor(drivers = [], vehicles = []){
        //the array represent the resource the organization own so dont need to be clear within operation
        this.drivers = drivers;
        this.vehicles = vehicles;
    }
}
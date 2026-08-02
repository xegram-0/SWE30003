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

require("dotenv/config");
const { PrismaClient } = require("@prisma/client");
const { PrismaBetterSqlite3 } = require("@prisma/adapter-better-sqlite3");

const adapter = new PrismaBetterSqlite3({
  url: process.env.DATABASE_URL || "file:./prisma/dev.db",
});

const prisma = new PrismaClient({ adapter });

async function createDriver({ name, username, password }) {
  return prisma.driver.create({
    data: {
      name,
      credential: { create: { username, password } },
    },
    include: { credential: true },
  });
}

async function getDriver(id) {
  return prisma.driver.findUnique({
    where: { id },
    include: { credential: true, vehicle: true, shipments: true },
  });
}

async function getAllDrivers() {
  return prisma.driver.findMany({
    include: { credential: true, vehicle: true, shipments: true },
  });
}

async function updateDriver(id, data) {
  return prisma.driver.update({ where: { id }, data });
}

async function deleteDriver(id) {
  const driver = await prisma.driver.delete({ where: { id } });
  await prisma.accountCredential.delete({ where: { id: driver.credentialId } });
  return driver;
}

async function createOrderManager({ name, username, password }) {
  return prisma.orderManager.create({
    data: {
      name,
      credential: { create: { username, password } },
    },
    include: { credential: true },
  });
}

async function getOrderManager(id) {
  return prisma.orderManager.findUnique({
    where: { id },
    include: { credential: true, shipments: true },
  });
}

async function getAllOrderManagers() {
  return prisma.orderManager.findMany({
    include: { credential: true, shipments: true },
  });
}

async function updateOrderManager(id, data) {
  return prisma.orderManager.update({ where: { id }, data });
}

async function deleteOrderManager(id) {
  const orderManager = await prisma.orderManager.delete({ where: { id } });
  await prisma.accountCredential.delete({ where: { id: orderManager.credentialId } });
  return orderManager;
}

async function createCustomer({ name, username, password }) {
  return prisma.customer.create({
    data: {
      name,
      credential: { create: { username, password } },
    },
    include: { credential: true },
  });
}

async function getCustomer(id) {
  return prisma.customer.findUnique({
    where: { id },
    include: {
      credential: true,
      orders: true,
      shipmentOfferings: true,
      shipmentTrackers: true,
    },
  });
}

async function getAllCustomers() {
  return prisma.customer.findMany({
    include: {
      credential: true,
      orders: true,
      shipmentOfferings: true,
      shipmentTrackers: true,
    },
  });
}

async function updateCustomer(id, data) {
  return prisma.customer.update({ where: { id }, data });
}

async function deleteCustomer(id) {
  const customer = await prisma.customer.delete({ where: { id } });
  await prisma.accountCredential.delete({ where: { id: customer.credentialId } });
  return customer;
}

async function createShipment({ driverId, orderManagerId, vehicleId }) {
  return prisma.shipment.create({
    data: { driverId, orderManagerId, vehicleId },
    include: { driver: true, orderManager: true, vehicle: true },
  });
}

async function getShipment(id) {
  return prisma.shipment.findUnique({
    where: { id },
    include: { driver: true, orderManager: true, vehicle: true, order: true },
  });
}

async function getAllShipments() {
  return prisma.shipment.findMany({
    include: { driver: true, orderManager: true, vehicle: true, order: true },
  });
}

async function updateShipment(id, data) {
  return prisma.shipment.update({ where: { id }, data });
}

async function deleteShipment(id) {
  return prisma.shipment.delete({ where: { id } });
}

async function createOrder({ customerId, shipmentId }) {
  return prisma.order.create({
    data: { customerId, shipmentId },
    include: { customer: true, shipment: true },
  });
}

async function getOrder(id) {
  return prisma.order.findUnique({
    where: { id },
    include: {
      customer: true,
      shipment: true,
      invoice: true,
      shipmentTracker: true,
    },
  });
}

async function getAllOrders() {
  return prisma.order.findMany({
    include: {
      customer: true,
      shipment: true,
      invoice: true,
      shipmentTracker: true,
    },
  });
}

async function updateOrder(id, data) {
  return prisma.order.update({ where: { id }, data });
}

async function deleteOrder(id) {
  return prisma.order.delete({ where: { id } });
}

module.exports = {
  createDriver,
  getDriver,
  getAllDrivers,
  updateDriver,
  deleteDriver,
  createOrderManager,
  getOrderManager,
  getAllOrderManagers,
  updateOrderManager,
  deleteOrderManager,
  createCustomer,
  getCustomer,
  getAllCustomers,
  updateCustomer,
  deleteCustomer,
  createShipment,
  getShipment,
  getAllShipments,
  updateShipment,
  deleteShipment,
  createOrder,
  getOrder,
  getAllOrders,
  updateOrder,
  deleteOrder,
};

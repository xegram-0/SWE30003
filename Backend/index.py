from sqlalchemy import create_engine, Column, Integer, String, ForeignKey
from sqlalchemy.orm import declarative_base, relationship, sessionmaker

engine = create_engine("sqlite:///prisma/dev.db")
Session = sessionmaker(bind=engine)
Base = declarative_base()


class AccountCredential(Base):
    __tablename__ = "AccountCredential"
    id = Column(Integer, primary_key=True)
    username = Column(String, unique=True, nullable=False)
    password = Column(String, nullable=False)


class Driver(Base):
    __tablename__ = "Driver"
    id = Column(Integer, primary_key=True)
    name = Column(String, nullable=False)
    credentialId = Column(Integer, ForeignKey("AccountCredential.id"), unique=True, nullable=False)
    credential = relationship("AccountCredential")


class OrderManager(Base):
    __tablename__ = "OrderManager"
    id = Column(Integer, primary_key=True)
    name = Column(String, nullable=False)
    credentialId = Column(Integer, ForeignKey("AccountCredential.id"), unique=True, nullable=False)
    credential = relationship("AccountCredential")


class Customer(Base):
    __tablename__ = "Customer"
    id = Column(Integer, primary_key=True)
    name = Column(String, nullable=False)
    credentialId = Column(Integer, ForeignKey("AccountCredential.id"), unique=True, nullable=False)
    credential = relationship("AccountCredential")


class Vehicle(Base):
    __tablename__ = "Vehicle"
    id = Column(Integer, primary_key=True)
    driverId = Column(Integer, ForeignKey("Driver.id"), unique=True, nullable=False)


class Shipment(Base):
    __tablename__ = "Shipment"
    id = Column(Integer, primary_key=True)
    driverId = Column(Integer, ForeignKey("Driver.id"), nullable=False)
    orderManagerId = Column(Integer, ForeignKey("OrderManager.id"), nullable=False)
    vehicleId = Column(Integer, ForeignKey("Vehicle.id"), unique=True, nullable=False)
    driver = relationship("Driver")
    orderManager = relationship("OrderManager")
    vehicle = relationship("Vehicle")


class Order(Base):
    __tablename__ = "Order"
    id = Column(Integer, primary_key=True)
    customerId = Column(Integer, ForeignKey("Customer.id"), nullable=False)
    shipmentId = Column(Integer, ForeignKey("Shipment.id"), unique=True, nullable=False)
    customer = relationship("Customer")
    shipment = relationship("Shipment")


def create_driver(name, username, password):
    session = Session()
    credential = AccountCredential(username=username, password=password)
    session.add(credential)
    session.flush()
    driver = Driver(name=name, credentialId=credential.id)
    session.add(driver)
    session.commit()
    session.refresh(driver)
    session.close()
    return driver


def get_driver(driver_id):
    session = Session()
    driver = session.get(Driver, driver_id)
    session.close()
    return driver


def get_all_drivers():
    session = Session()
    drivers = session.query(Driver).all()
    session.close()
    return drivers


def update_driver(driver_id, **fields):
    session = Session()
    session.query(Driver).filter(Driver.id == driver_id).update(fields)
    session.commit()
    driver = session.get(Driver, driver_id)
    session.close()
    return driver


def delete_driver(driver_id):
    session = Session()
    driver = session.get(Driver, driver_id)
    credential_id = driver.credentialId
    session.delete(driver)
    credential = session.get(AccountCredential, credential_id)
    session.delete(credential)
    session.commit()
    session.close()


def create_order_manager(name, username, password):
    session = Session()
    credential = AccountCredential(username=username, password=password)
    session.add(credential)
    session.flush()
    order_manager = OrderManager(name=name, credentialId=credential.id)
    session.add(order_manager)
    session.commit()
    session.refresh(order_manager)
    session.close()
    return order_manager


def get_order_manager(order_manager_id):
    session = Session()
    order_manager = session.get(OrderManager, order_manager_id)
    session.close()
    return order_manager


def get_all_order_managers():
    session = Session()
    order_managers = session.query(OrderManager).all()
    session.close()
    return order_managers


def update_order_manager(order_manager_id, **fields):
    session = Session()
    session.query(OrderManager).filter(OrderManager.id == order_manager_id).update(fields)
    session.commit()
    order_manager = session.get(OrderManager, order_manager_id)
    session.close()
    return order_manager


def delete_order_manager(order_manager_id):
    session = Session()
    order_manager = session.get(OrderManager, order_manager_id)
    credential_id = order_manager.credentialId
    session.delete(order_manager)
    credential = session.get(AccountCredential, credential_id)
    session.delete(credential)
    session.commit()
    session.close()


def create_customer(name, username, password):
    session = Session()
    credential = AccountCredential(username=username, password=password)
    session.add(credential)
    session.flush()
    customer = Customer(name=name, credentialId=credential.id)
    session.add(customer)
    session.commit()
    session.refresh(customer)
    session.close()
    return customer


def get_customer(customer_id):
    session = Session()
    customer = session.get(Customer, customer_id)
    session.close()
    return customer


def get_all_customers():
    session = Session()
    customers = session.query(Customer).all()
    session.close()
    return customers


def update_customer(customer_id, **fields):
    session = Session()
    session.query(Customer).filter(Customer.id == customer_id).update(fields)
    session.commit()
    customer = session.get(Customer, customer_id)
    session.close()
    return customer


def delete_customer(customer_id):
    session = Session()
    customer = session.get(Customer, customer_id)
    credential_id = customer.credentialId
    session.delete(customer)
    credential = session.get(AccountCredential, credential_id)
    session.delete(credential)
    session.commit()
    session.close()


def create_shipment(driver_id, order_manager_id, vehicle_id):
    session = Session()
    shipment = Shipment(driverId=driver_id, orderManagerId=order_manager_id, vehicleId=vehicle_id)
    session.add(shipment)
    session.commit()
    session.refresh(shipment)
    session.close()
    return shipment


def get_shipment(shipment_id):
    session = Session()
    shipment = session.get(Shipment, shipment_id)
    session.close()
    return shipment


def get_all_shipments():
    session = Session()
    shipments = session.query(Shipment).all()
    session.close()
    return shipments


def update_shipment(shipment_id, **fields):
    session = Session()
    session.query(Shipment).filter(Shipment.id == shipment_id).update(fields)
    session.commit()
    shipment = session.get(Shipment, shipment_id)
    session.close()
    return shipment


def delete_shipment(shipment_id):
    session = Session()
    shipment = session.get(Shipment, shipment_id)
    session.delete(shipment)
    session.commit()
    session.close()


def create_order(customer_id, shipment_id):
    session = Session()
    order = Order(customerId=customer_id, shipmentId=shipment_id)
    session.add(order)
    session.commit()
    session.refresh(order)
    session.close()
    return order


def get_order(order_id):
    session = Session()
    order = session.get(Order, order_id)
    session.close()
    return order


def get_all_orders():
    session = Session()
    orders = session.query(Order).all()
    session.close()
    return orders


def update_order(order_id, **fields):
    session = Session()
    session.query(Order).filter(Order.id == order_id).update(fields)
    session.commit()
    order = session.get(Order, order_id)
    session.close()
    return order


def delete_order(order_id):
    session = Session()
    order = session.get(Order, order_id)
    session.delete(order)
    session.commit()
    session.close()

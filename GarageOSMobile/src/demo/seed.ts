import type {
  ClientVehicle,
  LogEntry,
  MyVehicle,
  Order,
  OrderPart,
  OrderWork,
} from '@/types/domain';

// Stored rows keep the creation moment; labels and debt are derived on read,
// the same way the server does it.
export type VehicleRow = Omit<ClientVehicle, 'debt' | 'lastVisit'> & { visitedAt: string };
export type OrderRow = Omit<Order, 'date' | 'daysWaiting'> & {
  createdAt: string;
  photoIds: number[];
};
export type LogRow = Omit<LogEntry, 'date'> & { createdAt: string };
export type MyVehicleRow = Omit<MyVehicle, 'log'> & { log: LogRow[] };

export interface DemoState {
  nextId: number;
  vehicles: VehicleRow[];
  orders: OrderRow[];
  mine: MyVehicleRow[];
  photos: Record<string, string>;
}

const DAY = 86_400_000;

const ago = (days: number) => new Date(Date.now() - days * DAY).toISOString();

export function seed(): DemoState {
  let nextId = 100;

  const work = (
    description: string,
    price: number,
    paymentStatus: OrderWork['paymentStatus']
  ): OrderWork => ({ id: nextId++, description, price, paymentStatus });

  const part = (
    description: string,
    buy: number,
    sell: number,
    paymentStatus: OrderPart['paymentStatus']
  ): OrderPart => ({ id: nextId++, description, buy, sell, paymentStatus });

  const entry = (
    days: number,
    kind: LogRow['kind'],
    note: string,
    cost: number,
    mileage: number,
    mileageUnit: LogRow['mileageUnit'] = 'km'
  ): LogRow => ({ id: nextId++, createdAt: ago(days), kind, note, cost, mileage, mileageUnit });

  // Phones start with 000 on purpose: the call button is live, and no demo tap
  // may reach a real person.
  const vehicles: VehicleRow[] = [
    { id: 1, plate: 'АА1234ВВ', kind: 'Авто', make: 'Volkswagen', model: 'Passat B7', year: 2016, owner: 'Іван Петренко', phone: '0000000001', status: 'in_work', mileage: 145000, mileageUnit: 'km', visitedAt: ago(2) },
    { id: 2, plate: 'ВС5678КХ', kind: 'Авто', make: 'Toyota', model: 'Corolla', year: 2016, owner: 'Олена Коваль', phone: '0000000002', status: 'waiting_part', mileage: 98000, mileageUnit: 'km', visitedAt: ago(7) },
    { id: 3, plate: 'АХ9012ЕЕ', kind: 'Авто', make: 'Mazda', model: 'CX-5', year: 2019, owner: 'Петро Сидоренко', phone: '0000000003', status: 'ready', mileage: 76500, mileageUnit: 'km', visitedAt: ago(4) },
    { id: 4, plate: 'КА3344МН', kind: 'Авто', make: 'Skoda', model: 'Octavia', year: 2018, owner: 'Марія Литвин', phone: '0000000004', status: 'has_debt', mileage: 121000, mileageUnit: 'km', visitedAt: ago(3) },
    { id: 5, plate: 'АА7788ІІ', kind: 'Мото', make: 'Honda', model: 'CBR 600', year: 2012, owner: 'Іван Петренко', phone: '0000000001', status: 'ready', mileage: 32000, mileageUnit: 'km', visitedAt: ago(40) },
  ];

  const orders: OrderRow[] = [
    { id: 1, clientVehicleId: 5, createdAt: ago(40), description: 'Сезонне обслуговування', works: [work('Заміна оливи', 600, 'paid'), work('Чистка ланцюга', 400, 'paid')], parts: [part('Олива Motul 10W-40', 900, 1200, 'paid')], photoIds: [] },
    { id: 2, clientVehicleId: 1, createdAt: ago(20), description: 'Планове ТО, заміна оливи', works: [work('Заміна оливи й фільтрів', 900, 'paid')], parts: [part('Комплект фільтрів', 800, 1200, 'paid')], photoIds: [] },
    { id: 3, clientVehicleId: 2, createdAt: ago(7), description: 'Шум ременя ГРМ, чекаємо ролик', works: [work('Діагностика', 400, 'unpaid')], parts: [part('Ремінь ГРМ', 1500, 2000, 'unpaid')], photoIds: [] },
    { id: 4, clientVehicleId: 3, createdAt: ago(4), description: 'Планове ТО', works: [work('Заміна оливи', 700, 'paid'), work('Діагностика ходової', 500, 'paid')], parts: [part('Олива 5W-30, 5 л', 1600, 2100, 'paid')], photoIds: [] },
    { id: 5, clientVehicleId: 4, createdAt: ago(3), description: 'Заміна зчеплення', works: [work('Заміна зчеплення', 3500, 'unpaid')], parts: [part('Комплект зчеплення LuK', 5200, 6400, 'paid')], photoIds: [] },
    { id: 6, clientVehicleId: 1, createdAt: ago(2), description: 'Стукіт при гальмуванні, тече масло', works: [work('Заміна гальмівних колодок', 1200, 'paid'), work('Прокачка гальм', 700, 'unpaid')], parts: [part('Колодки передні Akebono', 900, 1350, 'unpaid')], photoIds: [] },
  ];

  const mine: MyVehicleRow[] = [
    { id: 1, kind: 'Мото', name: 'Honda CBR 125', year: 2019, mileage: 18400, mileageUnit: 'km', log: [entry(30, 'oil', 'Заміна оливи + фільтр', 1250, 17900), entry(75, 'brakes', 'Гальмівні колодки передні', 1800, 16200), entry(160, 'tires', 'Заміна гуми', 1200, 13900)] },
    { id: 2, kind: 'Авто', name: 'Mazda CX-5', year: 2014, mileage: 132500, mileageUnit: 'km', log: [entry(50, 'brakes', 'Гальмівні колодки', 2400, 131000)] },
    { id: 3, kind: 'Техніка', name: 'Мотоблок Кентавр', year: 2021, mileage: 420, mileageUnit: 'hours', log: [entry(130, 'filter', 'Заміна фільтра', 350, 400, 'hours')] },
  ];

  return { nextId, vehicles, orders, mine, photos: {} };
}

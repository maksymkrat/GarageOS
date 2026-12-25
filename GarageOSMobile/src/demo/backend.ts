import { Alert, Platform } from 'react-native';

import type {
  ClientVehicle,
  CreateClientVehicleInput,
  CreateLogEntryInput,
  CreateMyVehicleInput,
  CreateOrderInput,
  FinancePeriod,
  LogEntry,
  MyVehicle,
  Order,
  OrderPartInput,
  OrderWorkInput,
  Session,
  UpdateClientVehicleStatusInput,
} from '@/types/domain';

import { seed, type DemoState, type LogRow, type MyVehicleRow, type OrderRow, type VehicleRow } from './seed';

// An in-browser stand-in for GarageOSWeb, bundled only when EXPO_PUBLIC_DEMO=1.
// It answers the same endpoints with the same rules, so every screen runs
// unchanged; the data lives in this browser's localStorage.

const STATE_KEY = 'garageos.demo.state';
const SESSION_KEY = 'garageos.demo.session';
const LATENCY_MS = 150;

export class DemoError extends Error {
  constructor(
    message: string,
    readonly status: number
  ) {
    super(message);
  }
}

const storage = typeof window === 'undefined' ? undefined : window.localStorage;

function restore(): DemoState {
  try {
    const stored = storage?.getItem(STATE_KEY);
    if (stored) return JSON.parse(stored) as DemoState;
  } catch {
  }
  return seed();
}

let state = restore();

function persist(): void {
  try {
    storage?.setItem(STATE_KEY, JSON.stringify(state));
  } catch {
    // Out of quota, almost certainly photos: keep everything else.
    try {
      storage?.setItem(STATE_KEY, JSON.stringify({ ...withoutPhotos(state) }));
    } catch {
    }
  }
}

function withoutPhotos(from: DemoState): DemoState {
  return {
    ...from,
    photos: {},
    vehicles: from.vehicles.map((row) => ({ ...row, photoId: undefined })),
    mine: from.mine.map((row) => ({ ...row, photoId: undefined })),
    orders: from.orders.map((row) => ({ ...row, photoIds: [] })),
  };
}

export function loadSession(): Session | null {
  try {
    return JSON.parse(storage?.getItem(SESSION_KEY) ?? 'null') as Session | null;
  } catch {
    return null;
  }
}

export function saveSession(session: Session | null): void {
  try {
    if (session === null) storage?.removeItem(SESSION_KEY);
    else storage?.setItem(SESSION_KEY, JSON.stringify(session));
  } catch {
  }
}

export function explainSignIn(): void {
  Alert.alert('Демо', 'Telegram тут не потрібен: введіть будь-який номер, а потім будь-які 6 цифр.');
}

const id = () => state.nextId++;

function need<T>(row: T | undefined, message: string): T {
  if (row === undefined) throw new DemoError(message, 404);
  return row;
}

const vehicleRow = (key: number) =>
  need(state.vehicles.find((row) => row.id === key), 'Авто не знайдено');
const orderRow = (key: number) =>
  need(state.orders.find((row) => row.id === key), 'Наряд не знайдено');
const mineRow = (key: number) =>
  need(state.mine.find((row) => row.id === key), 'Техніку не знайдено');

function dateLabel(iso: string): string {
  const at = new Date(iso);
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${pad(at.getDate())}.${pad(at.getMonth() + 1)}.${at.getFullYear()}`;
}

function startOfDay(at: Date): Date {
  return new Date(at.getFullYear(), at.getMonth(), at.getDate());
}

function daysSince(iso: string): number {
  const span = startOfDay(new Date()).getTime() - startOfDay(new Date(iso)).getTime();
  return Math.max(0, Math.round(span / 86_400_000));
}

function debtOf(vehicleId: number): number {
  return state.orders
    .filter((order) => order.clientVehicleId === vehicleId)
    .flatMap((order) => [
      ...order.works.map((row) => ({ sum: row.price, status: row.paymentStatus })),
      ...order.parts.map((row) => ({ sum: row.sell, status: row.paymentStatus })),
    ])
    .reduce((sum, row) => (row.status === 'unpaid' ? sum + row.sum : sum), 0);
}

function toVehicle({ visitedAt, ...row }: VehicleRow): ClientVehicle {
  return { ...row, lastVisit: dateLabel(visitedAt), debt: debtOf(row.id) };
}

function toOrder({ createdAt, photoIds: _, ...row }: OrderRow, lines = true): Order {
  return {
    ...row,
    works: lines ? row.works : [],
    parts: lines ? row.parts : [],
    date: dateLabel(createdAt),
    daysWaiting: daysSince(createdAt),
  };
}

function toEntry({ createdAt, ...row }: LogRow): LogEntry {
  return { ...row, date: dateLabel(createdAt) };
}

function toMine(row: MyVehicleRow, withLog: boolean): MyVehicle {
  const log = [...row.log].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return { ...row, log: withLog ? log.map(toEntry) : [] };
}

function vehicleDetail(key: number) {
  const vehicle = vehicleRow(key);
  return {
    vehicle: toVehicle(vehicle),
    orders: newestFirst(state.orders.filter((row) => row.clientVehicleId === key)).map((row) =>
      toOrder(row)
    ),
    sameOwnerCount: state.vehicles.filter((row) => row.phone === vehicle.phone && row.id !== key)
      .length,
  };
}

function orderDetail(key: number) {
  const order = orderRow(key);
  return {
    order: toOrder(order),
    vehicle: toVehicle(vehicleRow(order.clientVehicleId)),
    photos: order.photoIds.map((photo) => ({ id: photo })),
  };
}

function newestFirst<T extends { id: number }>(rows: T[]): T[] {
  return [...rows].sort((a, b) => b.id - a.id);
}

function settle(orders: OrderRow[], vehicle: VehicleRow): void {
  for (const order of orders) {
    order.works = order.works.map((row) => ({ ...row, paymentStatus: 'paid' }));
    order.parts = order.parts.map((row) => ({ ...row, paymentStatus: 'paid' }));
  }
  vehicle.status = 'ready';
}

function finance(period: FinancePeriod) {
  const from = startOfDay(new Date());
  if (period === 'week') from.setDate(from.getDate() - 6);
  if (period === 'month') from.setMonth(from.getMonth() - 1, from.getDate() + 1);
  if (period === 'year') from.setFullYear(from.getFullYear() - 1, from.getMonth(), from.getDate() + 1);

  const visits = state.orders.filter((row) => new Date(row.createdAt) >= from);
  const works = visits
    .flatMap((row) => row.works)
    .reduce((sum, row) => (row.paymentStatus === 'paid' ? sum + row.price : sum), 0);
  const parts = visits
    .flatMap((row) => row.parts)
    .reduce((sum, row) => (row.paymentStatus === 'paid' ? sum + row.sell - row.buy : sum), 0);

  const debtors = state.vehicles
    .map(toVehicle)
    .filter((row) => row.debt > 0)
    .sort((a, b) => b.debt - a.debt);

  return {
    stats: { earned: works + parts, works, parts, visits: visits.length },
    debtors,
    totalDebt: debtors.reduce((sum, row) => sum + row.debt, 0),
  };
}

function session(phone = ''): Session {
  return {
    accessToken: 'demo',
    refreshToken: 'demo',
    expiresIn: 900,
    master: true,
    user: { id: 1, firstName: 'Гість', phone },
  };
}

function createVehicle(input: CreateClientVehicleInput): ClientVehicle {
  const phone = input.phone.replace(/\D/g, '').slice(-10);
  const now = new Date().toISOString();

  const row: VehicleRow = {
    id: id(),
    plate: input.plate.trim().toUpperCase(),
    kind: input.kind.trim(),
    make: input.make.trim(),
    model: input.model.trim(),
    year: input.year,
    mileage: input.mileage,
    mileageUnit: input.mileageUnit ?? 'km',
    // One phone is one client, and the name on file wins.
    owner: state.vehicles.find((known) => known.phone === phone)?.owner ?? input.owner.trim(),
    phone,
    status: input.createOrder ? 'in_work' : 'ready',
    visitedAt: now,
  };
  state.vehicles.push(row);

  if (input.createOrder) {
    state.orders.push({
      id: id(),
      clientVehicleId: row.id,
      createdAt: now,
      description: input.complaint?.trim() || 'Без опису',
      works: [],
      parts: [],
      photoIds: [],
    });
  }

  return toVehicle(row);
}

function createOrder(input: CreateOrderInput): Order {
  const vehicle = vehicleRow(input.clientVehicleId);
  const row: OrderRow = {
    id: id(),
    clientVehicleId: vehicle.id,
    createdAt: new Date().toISOString(),
    description: input.description.trim(),
    works: input.works.map((work) => ({ ...work, id: id() })),
    parts: input.parts.map((part) => ({ ...part, id: id() })),
    photoIds: [],
  };
  state.orders.push(row);
  vehicle.status = 'in_work';
  return toOrder(row);
}

type Handler = (ids: number[], body: any, query: URLSearchParams) => unknown;

const ROUTES: Record<string, Handler> = {
  'GET /auth/bot': () => ({ username: 'demo' }),
  'POST /auth/request-code': explainSignIn,
  'POST /auth/verify': (_, body: { phone: string }) => session(body.phone),
  'POST /auth/refresh': () => loadSession() ?? session(),
  'POST /auth/sign-out': () => undefined,
  'DELETE /account': () => {
    for (const path of Object.keys(state.photos)) {
      if (path.startsWith('/my-vehicles/')) delete state.photos[path];
    }
    state.mine = [];
  },

  'GET /client-vehicles': () => newestFirst(state.vehicles).map(toVehicle),
  'POST /client-vehicles': (_, body: CreateClientVehicleInput) => createVehicle(body),
  'GET /client-vehicles/#': ([key]) => vehicleDetail(key),
  'PUT /client-vehicles/#/status': ([key], body: UpdateClientVehicleStatusInput) => {
    const row = vehicleRow(key);
    row.status = body.status;
    return toVehicle(row);
  },
  'POST /client-vehicles/#/pay': ([key]) => {
    settle(state.orders.filter((row) => row.clientVehicleId === key), vehicleRow(key));
    return vehicleDetail(key);
  },
  'DELETE /client-vehicles/#/photo': ([key]) => {
    const row = vehicleRow(key);
    delete state.photos[`/client-vehicles/${key}/photo/${row.photoId}`];
    row.photoId = undefined;
    return toVehicle(row);
  },

  'GET /orders': (_, __, query) =>
    newestFirst(state.orders).map((row) => toOrder(row, query.get('includeLines') === 'true')),
  'POST /orders': (_, body: CreateOrderInput) => createOrder(body),
  'GET /orders/#': ([key]) => orderDetail(key),
  'PUT /orders/#': ([key], body: { description: string }) => {
    const row = orderRow(key);
    row.description = body.description.trim();
    return toOrder(row);
  },
  'DELETE /orders/#': ([key]) => {
    for (const photo of orderRow(key).photoIds) delete state.photos[`/orders/${key}/photos/${photo}`];
    state.orders = state.orders.filter((row) => row.id !== key);
  },
  'POST /orders/#/pay': ([key]) => {
    const row = orderRow(key);
    settle([row], vehicleRow(row.clientVehicleId));
    return orderDetail(key);
  },
  'DELETE /orders/#/photos/#': ([key, photo]) => {
    const row = orderRow(key);
    row.photoIds = row.photoIds.filter((known) => known !== photo);
    delete state.photos[`/orders/${key}/photos/${photo}`];
  },
  'POST /orders/#/works': ([key], body: OrderWorkInput) => {
    const work = { ...body, description: body.description.trim(), id: id() };
    orderRow(key).works.push(work);
    return work;
  },
  'PUT /orders/#/works/#': ([key, line], body: OrderWorkInput) => {
    const row = need(orderRow(key).works.find((work) => work.id === line), 'Роботу не знайдено');
    return Object.assign(row, body, { description: body.description.trim() });
  },
  'DELETE /orders/#/works/#': ([key, line]) => {
    const row = orderRow(key);
    row.works = row.works.filter((work) => work.id !== line);
  },
  'POST /orders/#/parts': ([key], body: OrderPartInput) => {
    const part = { ...body, description: body.description.trim(), id: id() };
    orderRow(key).parts.push(part);
    return part;
  },
  'PUT /orders/#/parts/#': ([key, line], body: OrderPartInput) => {
    const row = need(orderRow(key).parts.find((part) => part.id === line), 'Деталь не знайдено');
    return Object.assign(row, body, { description: body.description.trim() });
  },
  'DELETE /orders/#/parts/#': ([key, line]) => {
    const row = orderRow(key);
    row.parts = row.parts.filter((part) => part.id !== line);
  },

  'GET /finance': (_, __, query) => finance(query.get('period') as FinancePeriod),

  'GET /my-vehicles': (_, __, query) =>
    state.mine.map((row) => toMine(row, query.get('includeLog') === 'true')),
  'POST /my-vehicles': (_, body: CreateMyVehicleInput) => {
    const row: MyVehicleRow = { ...body, name: body.name.trim(), id: id(), log: [] };
    state.mine.push(row);
    return toMine(row, true);
  },
  'GET /my-vehicles/#': ([key], _, query) =>
    toMine(mineRow(key), query.get('includeLog') === 'true'),
  'PUT /my-vehicles/#': ([key], body: CreateMyVehicleInput) =>
    toMine(Object.assign(mineRow(key), body, { name: body.name.trim() }), true),
  'DELETE /my-vehicles/#': ([key]) => {
    delete state.photos[`/my-vehicles/${key}/photo/${mineRow(key).photoId}`];
    state.mine = state.mine.filter((row) => row.id !== key);
  },
  'DELETE /my-vehicles/#/photo': ([key]) => {
    const row = mineRow(key);
    delete state.photos[`/my-vehicles/${key}/photo/${row.photoId}`];
    row.photoId = undefined;
    return toMine(row, true);
  },
  'POST /my-vehicles/#/log': ([key], body: CreateLogEntryInput) => {
    const row = mineRow(key);
    const entry: LogRow = {
      ...body,
      note: body.note.trim(),
      id: id(),
      createdAt: new Date().toISOString(),
      mileageUnit: row.mileageUnit,
    };
    row.log.push(entry);
    return toEntry(entry);
  },
  'PUT /my-vehicles/#/log/#': ([key, line], body: CreateLogEntryInput) => {
    const entry = need(mineRow(key).log.find((row) => row.id === line), 'Запис не знайдено');
    return toEntry(
      Object.assign(entry, body, { note: body.note.trim(), mileage: body.mileage })
    );
  },
  'DELETE /my-vehicles/#/log/#': ([key, line]) => {
    const row = mineRow(key);
    row.log = row.log.filter((entry) => entry.id !== line);
  },
};

const wait = () => new Promise((resolve) => setTimeout(resolve, LATENCY_MS));

// The cache must not share objects with the store, or an edit would show up on
// screen before its request "finished".
const copy = <T>(value: unknown) =>
  (value === undefined ? undefined : JSON.parse(JSON.stringify(value))) as T;

export async function handle<T>(endpoint: string, body?: unknown): Promise<T> {
  await wait();

  const [path, query] = endpoint.split('?');
  const ids = (path.match(/\/\d+/g) ?? []).map((segment) => Number(segment.slice(1)));
  const route = ROUTES[path.replace(/\/\d+/g, '/#')];
  if (route === undefined) throw new DemoError(`Демо не знає запиту ${path}`, 404);

  const answer = copy<T>(route(ids, copy(body), new URLSearchParams(query)));
  if (!endpoint.startsWith('GET ') && !path.includes('/auth/')) persist();
  return answer;
}

async function toDataUrl(uri: string): Promise<string> {
  if (uri.startsWith('data:')) return uri;

  const blob = await (await fetch(uri)).blob();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(new DemoError('Не вдалося прочитати фото', 400));
    reader.readAsDataURL(blob);
  });
}

export async function handleUpload<T>(endpoint: string, uri: string): Promise<T> {
  const image = await toDataUrl(uri);
  const [, root, key] = endpoint.split(' ')[1].split('/');
  const owner = Number(key);

  let answer: unknown;

  if (root === 'orders') {
    const photo = id();
    orderRow(owner).photoIds.push(photo);
    state.photos[`/orders/${owner}/photos/${photo}`] = image;
    answer = { id: photo };
  } else {
    const row = root === 'client-vehicles' ? vehicleRow(owner) : mineRow(owner);
    delete state.photos[`/${root}/${owner}/photo/${row.photoId}`];
    row.photoId = String(id());
    state.photos[`/${root}/${owner}/photo/${row.photoId}`] = image;
    answer = root === 'client-vehicles' ? toVehicle(row as VehicleRow) : toMine(row as MyVehicleRow, true);
  }

  persist();
  return copy<T>(answer);
}

export function photoSource(path: string): { uri: string } {
  return { uri: state.photos[path.split('?')[0]] ?? '' };
}

const PAGE_CSS = `
  html, body { background: #1A1714; overscroll-behavior: none; }
  #root { width: 100%; max-width: 480px; margin: 0 auto; height: 100dvh; }
  input, textarea { outline: none; }
  @media (pointer: coarse) { input, textarea { font-size: 16px !important; } }
`;

if (Platform.OS === 'web' && typeof document !== 'undefined') {
  // react-native-web ships Alert as a no-op, which would swallow every notice.
  Alert.alert = (title, message) => window.alert(message ? `${title}\n\n${message}` : title);

  document.documentElement.lang = 'uk';
  const style = document.createElement('style');
  style.textContent = PAGE_CSS;
  document.head.appendChild(style);
}

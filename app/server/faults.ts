// Faults are armed per customer and live in memory. They exist only in test mode,
// because only the test controls can arm them.

export type FaultName = 'search-slow' | 'order-submit-500';
export const FAULT_NAMES: FaultName[] = ['search-slow', 'order-submit-500'];

interface Fault {
  delayMs: number;
  /** How many more requests the fault applies to. Infinity means until cleared. */
  remaining: number;
}

const faults = new Map<string, Map<FaultName, Fault>>();

export function armFault(
  customerId: string,
  name: FaultName,
  options: { delayMs?: number; times?: number },
): void {
  const forCustomer = faults.get(customerId) ?? new Map<FaultName, Fault>();
  forCustomer.set(name, {
    delayMs: options.delayMs ?? 3000,
    remaining: options.times ?? (name === 'order-submit-500' ? 1 : Infinity),
  });
  faults.set(customerId, forCustomer);
}

/** Returns the fault if it is armed for this customer, and counts one use of it. */
export function takeFault(customerId: string | undefined, name: FaultName): Fault | null {
  if (!customerId) return null;
  const forCustomer = faults.get(customerId);
  const fault = forCustomer?.get(name);
  if (!forCustomer || !fault) return null;
  fault.remaining -= 1;
  if (fault.remaining <= 0) forCustomer.delete(name);
  return fault;
}

export function clearFaults(customerId: string): void {
  faults.delete(customerId);
}

export function clearAllFaults(): void {
  faults.clear();
}

import bcrypt from 'bcrypt';

// Each step up doubles the work, for us and for anyone guessing stolen hashes.
const COST = 12;

/** bcrypt ignores anything past this, so longer passwords are refused at sign-up. */
export const MAX_PASSWORD_BYTES = 72;

/** The result holds the random salt and the cost as well as the hash. */
export const hashPassword = (password: string) => bcrypt.hash(password, COST);

const unusedHash = hashPassword('');

/** Without a stored hash it does the same work, then answers false. */
export async function checkPassword(password: string, stored?: string): Promise<boolean> {
  const matches = await bcrypt.compare(password, stored ?? (await unusedHash));
  return stored !== undefined && matches;
}

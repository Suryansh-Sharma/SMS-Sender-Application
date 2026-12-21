import crypto from "crypto";

export const hashPassword = (plain) => {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(plain, salt, 64).toString("hex");
  return `scrypt$${salt}$${hash}`;
};

export const verifyPassword = (plain, stored) => {
  if (!stored || !stored.startsWith("scrypt$")) {
    return plain === stored;
  }

  const [algorithm, salt, storedHash] = stored.split("$");
  if (algorithm !== "scrypt" || !salt || !storedHash) {
    return false;
  }

  const hash = crypto.scryptSync(plain, salt, 64).toString("hex");
  const hashBuffer = Buffer.from(hash, "hex");
  const storedBuffer = Buffer.from(storedHash, "hex");
  if (hashBuffer.length !== storedBuffer.length) {
    return false;
  }

  return crypto.timingSafeEqual(hashBuffer, storedBuffer);
};

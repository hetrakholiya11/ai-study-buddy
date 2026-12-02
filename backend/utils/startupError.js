const safeCodes = {
  ENOTFOUND: 'DNS lookup could not find the host.',
  ENODATA: 'DNS returned no records for the host.',
  EAI_AGAIN: 'DNS lookup temporarily failed.',
  ECONNREFUSED: 'The connection was refused.',
  ETIMEOUT: 'The request timed out.',
  ETIMEDOUT: 'The connection timed out.',
  ECONNRESET: 'The connection closed unexpectedly.',
  EADDRINUSE: 'The HTTP port is already in use.',
  EADDRNOTAVAIL: 'The configured HTTP bind address is unavailable.',
  ERR_INVALID_URL: 'A configured URL is invalid.',
  MONGO_URI_MISSING: 'Set MONGO_URI in the backend environment.',
  MONGO_URI_INVALID: 'MONGO_URI must begin with mongodb:// or mongodb+srv://.',
  PORT_INVALID: 'PORT must be an integer from 1 to 65535.',
};

export function startupError(stage, error) {
  const name = /^[A-Za-z][A-Za-z0-9]{0,60}$/.test(error?.name ?? '') ? error.name : 'Error';
  const code = Number.isSafeInteger(error?.code) || Object.hasOwn(safeCodes, error?.code) ? error.code : null;
  const category = error?.syscall === 'querySrv' || error?.syscall === 'queryTxt' ? ' MongoDB SRV/TXT DNS lookup.' : '';
  let hint = code == null ? '' : safeCodes[code];
  if (stage === 'MongoDB connection') {
    if (code === 18 || code === 8000 && /auth/i.test(error?.message ?? '')) hint = 'MongoDB rejected the database credentials.';
    else if (!hint && name === 'MongoServerSelectionError') hint = 'Check the cluster status, network access list, and database connection settings.';
  } else if (stage === 'MongoDB indexes' && code === 11000) {
    hint = 'An existing record conflicts with a unique index.';
  }
  return `Study Buddy failed at ${stage}: ${name}${code == null ? '' : ` [${code}]`}.${category}${hint ? ' ' + hint : ''}`;
}

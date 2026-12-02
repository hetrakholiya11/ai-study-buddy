import { useEffect, useState } from 'react';
import { requestError } from './api';

export function studyError(error, fallback) {
  return requestError(error, error.isAxiosError ? fallback : (error.message || fallback));
}

export default function useStudyData(load, key = '', fallback = 'Could not load this study item. Try again.') {
  const [revision, setRevision] = useState(0);
  const [result, setResult] = useState(null);

  useEffect(() => {
    if (key === null) return undefined;
    const controller = new AbortController();
    load(key, controller.signal).then((data) => {
      if (!controller.signal.aborted) setResult({ key, revision, data });
    }).catch((error) => {
      if (!controller.signal.aborted) setResult({ key, revision, error: studyError(error, fallback) });
    });
    return () => controller.abort();
  }, [load, key, revision, fallback]);

  const current = result?.key === key && result.revision === revision ? result : null;
  return {
    data: current?.data, error: current?.error, loading: key !== null && !current,
    reload: () => setRevision((previous) => previous + 1),
  };
}

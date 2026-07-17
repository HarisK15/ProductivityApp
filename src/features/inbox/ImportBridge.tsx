import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useStore } from '../../state/store';
import { parseTaskImport } from './parseImport';

/**
 * On load, reads any `?import=...` params (the Apple Shortcuts bridge), adds the
 * tasks, strips the query so a refresh won't re-import, and flashes a toast.
 * Renders nothing except the transient confirmation.
 */
export function ImportBridge(): JSX.Element | null {
  const { state, importTasks } = useStore();
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    const parsed = parseTaskImport(window.location.search, state.activeDay);
    if (!parsed) return;

    const added = importTasks(parsed.titles, parsed.day);

    // Remove the query string so reloading the page doesn't import again.
    window.history.replaceState(null, '', window.location.pathname + window.location.hash);

    setToast(added > 0 ? `Imported ${added} task${added === 1 ? '' : 's'} from Shortcuts` : 'Nothing new to import');
    const id = window.setTimeout(() => setToast(null), 3400);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <AnimatePresence>
      {toast && (
        <motion.div
          initial={{ opacity: 0, y: -16 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -16 }}
          className="glass fixed inset-x-0 top-[calc(env(safe-area-inset-top)+0.75rem)] z-40 mx-auto w-max max-w-[90%] rounded-full px-4 py-2 text-sm text-star-white"
        >
          {toast}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

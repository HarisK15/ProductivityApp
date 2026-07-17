import { useState } from 'react';
import { motion } from 'framer-motion';
import { StoreProvider } from './state/store';
import { ImportBridge } from './features/inbox/ImportBridge';
import { Nav, type Tab } from './components/Nav';
import { TodayScreen } from './features/today/TodayScreen';
import { AtlasScreen } from './features/atlas/AtlasScreen';
import { FriendsScreen } from './features/friends/FriendsScreen';
import { SettingsScreen } from './features/settings/SettingsScreen';

const SCREENS: Record<Tab, () => JSX.Element> = {
  today: TodayScreen,
  atlas: AtlasScreen,
  friends: FriendsScreen,
  settings: SettingsScreen,
};

export default function App(): JSX.Element {
  const [tab, setTab] = useState<Tab>('today');
  const Screen = SCREENS[tab];

  return (
    <StoreProvider>
      <ImportBridge />
      <main className="relative min-h-full">
        <motion.div
          key={tab}
          initial={{ y: 10 }}
          animate={{ y: 0 }}
          transition={{ type: 'spring', stiffness: 320, damping: 32 }}
        >
          <Screen />
        </motion.div>
        <Nav tab={tab} onChange={setTab} />
      </main>
    </StoreProvider>
  );
}

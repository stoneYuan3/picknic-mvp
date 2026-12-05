import { createContext, useContext, useState, type PropsWithChildren, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { MaxContentWidth, NavBarHeight } from '@/constants/theme';
import { useNavBottomInset } from '@/hooks/use-nav-bottom-inset';

type Entry = { owner: string; node: ReactNode };
type Register = (owner: string, node: ReactNode | null) => void;

// Two contexts: screens only need the (stable) setter, so registering a mascot re-renders the host, not the screen
const RegisterContext = createContext<Register | null>(null);
const NodeContext = createContext<Entry | null>(null);

// Holds the focused tab screen's floating mascot, so it can be drawn above the nav bar (the active tab's bump is a
// later sibling of the screens, so anything inside a screen sits under it)
export function MascotLayerProvider({ children }: PropsWithChildren) {
  const [entry, setEntry] = useState<Entry | null>(null);
  const [register] = useState<Register>(() => (owner: string, node: ReactNode | null) =>
    setEntry((current) => {
      if (node !== null) return { owner, node };
      return current?.owner === owner ? null : current; // a late blur mustn't clear the next screen's mascot
    }),
  );

  return (
    <RegisterContext.Provider value={register}>
      <NodeContext.Provider value={entry}>{children}</NodeContext.Provider>
    </RegisterContext.Provider>
  );
}

export function useMascotLayer(): Register {
  const register = useContext(RegisterContext);
  if (!register) throw new Error('useMascotLayer must be used inside MascotLayerProvider');
  return register;
}

// Render after the tab bar: pinned to the bar's top edge, in the same centred column as the screens
export function MascotLayerHost() {
  const entry = useContext(NodeContext);
  const bottomInset = useNavBottomInset();
  if (!entry) return null;

  return (
    <View pointerEvents="box-none" style={[styles.host, { bottom: NavBarHeight + bottomInset }]}>
      <View pointerEvents="box-none" style={styles.column}>
        {entry.node}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  host: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  column: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignItems: 'flex-end',
  },
});

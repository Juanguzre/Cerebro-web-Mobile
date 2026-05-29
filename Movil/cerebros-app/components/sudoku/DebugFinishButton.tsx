// components/sudoku/DebugFinishButton.tsx

import { Button } from 'react-native-paper';

type DebugFinishButtonProps = {
  onFinish: () => void;
};

export function DebugFinishButton({ onFinish }: DebugFinishButtonProps) {
  if (!__DEV__) return null;

  return (
    <Button
      mode="outlined"
      onPress={onFinish}
      textColor="orange"
      style={{ borderColor: 'orange', marginTop: 8 }}
    >
      [DEV] Simular partida terminada
    </Button>
  );
}

import { View } from "react-native";

import { useAppTheme } from "@/constants/theme";

export default function SettingsRoute() {
  const theme = useAppTheme();

  return <View style={{ flex: 1, backgroundColor: theme.colors.background }} />;
}

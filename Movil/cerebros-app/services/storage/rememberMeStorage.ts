import AsyncStorage from "@react-native-async-storage/async-storage";
import * as SecureStore from "expo-secure-store";

const REMEMBER_ME_KEY = "remember_me_enabled";
const REMEMBERED_EMAIL_KEY = "remembered_email";
const REMEMBERED_PASSWORD_KEY = "remembered_password";

export type RememberedCredentials = {
  email: string;
  password: string;
};

export const rememberMeStorage = {
  async setRememberedCredentials(
    credentials: RememberedCredentials,
  ): Promise<void> {
    await AsyncStorage.setItem(REMEMBER_ME_KEY, "true");
    await AsyncStorage.setItem(REMEMBERED_EMAIL_KEY, credentials.email);
    await SecureStore.setItemAsync(
      REMEMBERED_PASSWORD_KEY,
      credentials.password,
    );
  },

  async getRememberedCredentials(): Promise<RememberedCredentials | null> {
    const enabled = await AsyncStorage.getItem(REMEMBER_ME_KEY);
    if (enabled !== "true") return null;

    const email = await AsyncStorage.getItem(REMEMBERED_EMAIL_KEY);
    const password = await SecureStore.getItemAsync(REMEMBERED_PASSWORD_KEY);

    if (!email || !password) return null;

    return { email, password };
  },

  async clearRememberedCredentials(): Promise<void> {
    await AsyncStorage.removeItem(REMEMBER_ME_KEY);
    await AsyncStorage.removeItem(REMEMBERED_EMAIL_KEY);
    await SecureStore.deleteItemAsync(REMEMBERED_PASSWORD_KEY);
  },

  async isRememberMeEnabled(): Promise<boolean> {
    return (await AsyncStorage.getItem(REMEMBER_ME_KEY)) === "true";
  },
};

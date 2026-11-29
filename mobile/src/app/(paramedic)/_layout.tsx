import { Stack } from 'expo-router';

export default function ParamedicLayout() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="verification" />
    </Stack>
  );
}

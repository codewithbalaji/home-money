import { Tabs } from "expo-router";
import { TabBar } from "../../components/tab-bar";

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: "transparent" } }}
      tabBar={(props) => <TabBar {...props} />}
    >
      <Tabs.Screen name="index" />
      <Tabs.Screen name="report" />
      <Tabs.Screen name="plan" />
      <Tabs.Screen name="settings" />
    </Tabs>
  );
}

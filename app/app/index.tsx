import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { HelloCard } from "../components/hello-card";

export default function Index() {
  const insets = useSafeAreaInsets();
  return (
    <View
      className="flex-1 justify-center bg-bg px-4"
      style={{ paddingTop: insets.top, paddingBottom: insets.bottom }}
    >
      <HelloCard />
    </View>
  );
}

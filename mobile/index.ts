// App entry: register the background task and the widget handler before expo-router boots.
import { registerWidgetTaskHandler } from "react-native-android-widget";
import "./src/lib/background";
import { registerNotificationListener } from "./src/lib/notification-listener";
import { widgetTaskHandler } from "./src/widget/handler";
import "expo-router/entry";

registerWidgetTaskHandler(widgetTaskHandler);
registerNotificationListener();

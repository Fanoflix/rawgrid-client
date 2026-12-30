import { useEffect } from "react";

import { subscribe } from "@/lib/command-bus";
import { useReportToolStatus } from "@/lib/tool-status";
import { useColorPicker } from "@/tools/color-picker/lib/use-color-picker";

export function useColorPickerWithCommands() {
  const colorPicker = useColorPicker();

  useReportToolStatus("color-picker", colorPicker.color);

  useEffect(() => {
    return subscribe("color:set", (payload) => {
      if (payload) colorPicker.setColor(payload);
    });
  });

  return colorPicker;
}

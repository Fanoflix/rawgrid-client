import { UNIX_TIMESTAMP_COPY } from "@/copy/unix-timestamp";

export interface TimestampFormatOption {
  id: "date-string" | "iso" | "locale";
  label: string;
}

export interface UnixTimestampState {
  input: string;
  format: TimestampFormatOption["id"];
}

export const TIMESTAMP_FORMAT_OPTIONS: TimestampFormatOption[] = [
  { id: "date-string", label: UNIX_TIMESTAMP_COPY.formats["date-string"] },
  { id: "iso", label: UNIX_TIMESTAMP_COPY.formats.iso },
  { id: "locale", label: UNIX_TIMESTAMP_COPY.formats.locale },
];

export const DEFAULT_UNIX_TIMESTAMP_STATE: UnixTimestampState = {
  input: "",
  format: "date-string",
};

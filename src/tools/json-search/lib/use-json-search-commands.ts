import { useEffect } from "react";

import { JSON_SEARCH_COPY } from "@/copy/json-search";
import { subscribe } from "@/lib/command-bus";
import { useReportToolStatus } from "@/lib/tool-status";
import { useJsonSearch } from "@/tools/json-search/lib/use-json-search";

export function useJsonSearchWithCommands() {
  const jsonSearch = useJsonSearch();
  const matchCount = jsonSearch.matches.length;

  useReportToolStatus(
    "json-search",
    matchCount > 0 ? JSON_SEARCH_COPY.matchCount(matchCount) : null
  );

  useEffect(() => {
    return subscribe("json:set", (payload) => {
      if (payload) jsonSearch.loadJson(payload);
    });
  });

  return jsonSearch;
}

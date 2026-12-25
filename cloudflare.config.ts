import { bindings, defineConfig } from "cf/config";

export default defineConfig({
	worker: {
		name: "kindle-dashboard",
		compatibilityDate: "2026-12-25",
		entrypoint: "src/index.ts",
		observability: {
			enabled: true,
			traces: {
				enabled: true,
			},
		},
		env: {
			CITY_NAME: bindings.text("新北市 板橋區"),
			CWA_COUNTY: bindings.text("新北市"),
			CWA_TOWN: bindings.text("板橋區"),
			CWA_STATION_ID: bindings.text("466881"),
			LATITUDE: bindings.text("25.0120"),
			LONGITUDE: bindings.text("121.4657"),
			TIMEZONE: bindings.text("Asia/Taipei"),
		},
	},
});

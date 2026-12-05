interface ImportMetaEnv {
    readonly VITE_API_URL: string;
    readonly VITE_RESTAURANT_TIMEZONE?: string;
}
interface ImportMeta {
    readonly env: ImportMetaEnv;
}
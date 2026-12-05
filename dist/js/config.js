// Backend settings.
// The publishable key is meant to be public: Row Level Security in Supabase decides
// what each signed-in person can see. NEVER put the service_role / secret key here.
//
// Leave SUPABASE_URL empty to run the on-device demo instead (data in localStorage).
// You can also force the demo for one visit by opening the site with ?demo.

export const SUPABASE_URL = 'https://yswynplxghvaxakamyll.supabase.co';
export const SUPABASE_KEY = 'sb_publishable_5kjH9G76C_oc9k_pysDFQg_T360Srxl';

// FastAPI backend (backend/). Runs on the lead's computer for now; change to the
// hosted address once it's deployed. Only needed for invites.
export const API_URL = 'http://localhost:8001';

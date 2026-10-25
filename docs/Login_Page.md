# Login design

Implements Figma `gMAKG5ZbAVrZKGV1hnnuo7`, node `10:3064`, in the existing `LoginForm`.

The scoped styles reproduce the 793px form panel, 551px content width, 90px logo, and image crop at 1440x1024. Below 761px the form fills the screen and the photo is hidden. Original Figma assets are stored under `client/public/images/login`. The 9.76 MB source photo is lazy-loaded to avoid fetching the hidden mobile image; its original fidelity is preserved.

Password and Facebook authentication handlers are unchanged. Native validation, password visibility, checkbox interaction, logo back navigation, and desktop/mobile rendering were checked in the browser. The production client build passes; full client typecheck still fails on existing errors outside this screen.

Existing behavior retained: Remember me is local checkbox state and does not change Supabase session persistence. The email helper text comes from Figma; password sign-in does not send a verification link. Live password/OAuth authentication was not exercised.

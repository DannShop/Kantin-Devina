# Kantin Devina Development Rules

## Product
Build a promotional website and lightweight CMS for Kantin Devina.

## Stack
- Vanilla HTML5
- Custom CSS3
- Vanilla JavaScript ES Modules
- Supabase JS SDK v2
- Supabase PostgreSQL
- Supabase Auth
- Supabase Storage
- Vercel static hosting

## Strict Restrictions
- Do not use React.
- Do not use Next.js.
- Do not use Vue.
- Do not use Angular.
- Do not introduce a build framework.
- Do not add unnecessary dependencies.
- Do not expose Supabase service_role key.
- Do not invent business data, prices, testimonials, or promotions.

## Design
- Modern Warm Food & Fresh Canteen.
- Warm Cream: #F8F5EE
- Tomato Red: #D94B2B
- Leaf Green: #234C36
- Golden Yellow: #F2B84B
- Charcoal: #292821
- Heading: Plus Jakarta Sans
- Body: Inter
- Mobile-first and responsive.

## Security
- Use Supabase Auth.
- Use Row Level Security.
- Public users may only read public records.
- Only authorized admins may manage content.
- Never trust frontend-only authorization.
- Validate all form input and uploaded files.

## Workflow
- Inspect existing files before editing.
- Make incremental changes.
- Do not overwrite unrelated work.
- Explain changed files after implementation.
- Run appropriate tests after every meaningful phase.
- Do not continue to the next phase if the current phase is broken.
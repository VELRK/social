# Frontend

Next.js App Router, TypeScript, React Hook Form, Zod, Axios API clients, server-side auth where appropriate, responsive desktop + tablet + mobile.

Admin UI must feel like Shopify Admin + modern SaaS + enterprise RBAC. Not a basic Bootstrap CRUD project.

## Routing

```text
/app
  /(auth)
  /(dashboard)
  /admin
  /business
```

Protect routes with authentication and authorization. Backend returns accessible modules; sidebar is permission-driven. If the user lacks permission: do not show menu, do not allow route, do not allow API.

Frontend permission checks are UX only.

## API clients

Do not scatter fetch/axios across components.

```text
apiClient, authClient, productClient, orderClient, customerClient,
inventoryClient, roleClient, permissionClient
```

Handle 400, 401 (Session expired), 403 (no permission), 404, 409, 422, 429, 500 with useful messages.

## Reusable components

```text
DataTable, SearchBar, FilterBar, Pagination, PageHeader, PermissionGate,
ConfirmModal, FormModal, ViewDrawer, StatusBadge, EmptyState,
LoadingState, ErrorState, FileUploader, ImageUploader, Select,
MultiSelect, DatePicker
```

Also: DeleteModal, ViewModal, StatusModal, RolePermissionModal, ImageUploadModal, FilterModal.

Every page: loading, empty, error, success. No blank screens.

## CRUD page

Page header, title, description, add button, search, filters, status filter, date filter, export, bulk actions, data table, pagination, row actions.

Row actions: View, Edit, Duplicate, Activate/Deactivate, Delete — only if permitted.

Prefer `[Eye] [Edit] [More]`. More: View, Edit, Duplicate, Activate, Deactivate, Delete. Do not overcrowd tables.

Tables: server-side pagination, search, sorting, filtering, column visibility, bulk selection, export, responsive. Never load thousands of rows into the browser. Tables must not destroy mobile layout.

## Icons

One library: Lucide. Every module has an icon. Icon-only buttons need tooltips.

View → Eye, Edit → Pencil, Delete → Trash, Add → Plus, Export → Download, Import → Upload, Search → Search, Filter → Filter, Settings → Settings, Permission → Shield.

No random emojis. Do not use text-only action buttons everywhere.

## Modals and drawers

Professional dialogs. No `confirm()` or `alert()`. Destructive actions require confirmation.

Drawers for quick view (product, customer, order, user, role permissions). Full pages for complex editing.

## Product and order UI (when those modules exist)

Product create/edit tabs: Basic, Pricing, Inventory, Variants, Attributes, Images, SEO, Shipping, Advanced. Inline validation.

Order detail: header, customer, items, pricing, payment, shipping, timeline, notes, activity.

## Role permission UI

Permission matrix: Module | View | Create | Update | Delete | Export | Other. Select All, Select Module, Clear Module.

## Forms

Loading, validation, server errors, success notification, reset, cancel, unsaved changes. Reusable form components.

## Layout

Desktop: Sidebar + Header + Content. Mobile: collapsible sidebar, mobile header, responsive tables, drawer actions.

## Audit UI

User, action, module, entity, date, IP, changes. Click opens detail drawer with Before / After.

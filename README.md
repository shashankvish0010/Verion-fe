# LawFirm Frontend - Outspark-Style 10-Stack Architecture

This frontend follows the **Outspark-Style 10-Stack Rules** for API integration, providing a clean, maintainable, and scalable architecture that matches the Outspark project pattern.

## 🏗️ **Outspark-Style 10-Stack Architecture Overview**

The application is organized into **features** where each feature follows a consistent structure that matches the Outspark project:

```
features/
├── feature-name/
│   ├── calls.ts        # API calls and types (combined)
│   ├── hooks.ts        # React Query hooks
│   ├── components/     # React components
│   └── index.ts        # Feature exports
├── shared/             # Shared utilities and types
│   ├── api/            # Common API client
│   ├── types/          # Shared interfaces
│   ├── utils/          # Common utilities
│   └── index.ts        # Shared exports
└── app/                # Next.js app router pages
```

## 📁 **Feature Structure (Outspark Pattern)**

### **1. Calls Layer (`calls.ts`)**
- **Purpose**: All API calls, types, and interfaces in one file
- **Responsibilities**: 
  - HTTP client configuration
  - Request/response handling
  - Type definitions
  - API endpoints
- **File**: `calls.ts`

### **2. Hooks Layer (`hooks.ts`)**
- **Purpose**: React Query hooks for state management
- **Responsibilities**:
  - API state management using React Query
  - Loading states
  - Error handling
  - Data fetching logic
  - Query keys
- **File**: `hooks.ts`

### **3. Components Layer (`/components`)**
- **Purpose**: React components for UI
- **Responsibilities**:
  - Rendering UI
  - Using hooks for data
  - Handling user interactions
- **File**: `ComponentName.tsx`

### **4. Index Layer (`index.ts`)**
- **Purpose**: Feature exports and public API
- **Responsibilities**:
  - Exporting hooks
  - Exporting types
  - Exporting components
  - Exporting API calls
  - Exporting query keys

## 🔧 **Implementation Examples**

### **Authentication Feature**

```typescript
// features/auth/calls.ts
export interface User {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  role: string;
}

export const authCalls = {
  login: async (credentials: LoginCredentials): Promise<AuthResponse> => {
    const response = await apiClient.post(API_ENDPOINTS.AUTH.LOGIN, credentials);
    return response.data;
  },
};

// features/auth/hooks.ts
export const useLogin = () => {
  return useMutation({
    mutationFn: authCalls.login,
    onSuccess: (data) => {
      // Handle success
    },
  });
};

// features/auth/index.ts
export * from './hooks';
export type { User, AuthResponse } from './calls';
export { authKeys } from './hooks';
export { authCalls } from './calls';
export { default as LoginModal } from './components/LoginModal';
```

### **Dashboard Feature**

```typescript
// features/dashboard/calls.ts
export interface DashboardData {
  user: DashboardUserData;
  stats: DashboardStatsData;
}

export const dashboardCalls = {
  getDashboardData: async (): Promise<DashboardResponse> => {
    const response = await apiClient.get(API_ENDPOINTS.DASHBOARD.DATA);
    return response.data;
  },
};

// features/dashboard/hooks.ts
export const useDashboardData = () => {
  return useQuery({
    queryKey: dashboardKeys.data(),
    queryFn: dashboardCalls.getDashboardData,
    staleTime: 5 * 60 * 1000,
  });
};

// features/dashboard/index.ts
export * from './hooks';
export type { DashboardData } from './calls';
export { dashboardKeys } from './hooks';
export { dashboardCalls } from './calls';
export { default as Dashboard } from './components/Dashboard';
```

## 🚀 **Key Benefits of Outspark Pattern**

### **1. Simplified Structure**
- **Combined Files**: Types and API calls in `calls.ts`
- **React Query**: Modern state management with caching
- **Clean Exports**: Single index file for all exports

### **2. React Query Integration**
- **Automatic Caching**: Built-in caching and invalidation
- **Loading States**: Automatic loading and error states
- **Optimistic Updates**: Better user experience
- **Background Refetching**: Always fresh data

### **3. Type Safety**
- **Unified Types**: Types defined with API calls
- **Automatic Inference**: React Query infers types
- **Consistent Interfaces**: Same types across the app

### **4. Performance**
- **Smart Caching**: Avoid unnecessary API calls
- **Background Updates**: Keep data fresh
- **Optimistic UI**: Immediate user feedback

## 📋 **Outspark 10-Stack Rules**

### **Rule 1: Feature Organization**
- Each feature has its own folder
- Follow the 4-layer structure: `calls.ts`, `hooks.ts`, `components/`, `index.ts`

### **Rule 2: Calls File Structure**
- All types and interfaces in `calls.ts`
- API functions in the same file
- Export types and API calls

### **Rule 3: React Query Hooks**
- Use `useQuery` for data fetching
- Use `useMutation` for data mutations
- Define query keys for caching
- Handle loading, error, and success states

### **Rule 4: Component Integration**
- Components use hooks for data
- No direct API calls in components
- Handle UI states from hooks

### **Rule 5: Export Strategy**
- Export everything from `index.ts`
- Use barrel exports for clean imports
- Maintain feature encapsulation

### **Rule 6: Shared API Client**
- Centralized API configuration
- Automatic token handling
- Error interceptors
- Consistent error handling

### **Rule 7: Query Key Management**
- Define query keys in hooks
- Use consistent naming patterns
- Enable proper cache invalidation

### **Rule 8: Error Handling**
- Centralized in API client
- Consistent error messages
- Proper error boundaries

### **Rule 9: Loading States**
- Automatic from React Query
- Consistent loading indicators
- Skeleton loaders when appropriate

### **Rule 10: Authentication**
- Token management in API client
- Automatic logout on 401
- Secure token storage

## 🛠️ **Development Workflow**

### **Adding a New Feature**

1. **Create Feature Folder**
   ```bash
   mkdir -p features/new-feature/components
   ```

2. **Create Calls File** (`calls.ts`)
   ```typescript
   import { apiClient, API_ENDPOINTS } from '@/shared/api/apiClient';
   
   // Types and Interfaces
   export interface NewFeatureData {
     id: string;
     name: string;
   }
   
   // API Calls
   export const newFeatureCalls = {
     getData: async (): Promise<NewFeatureData[]> => {
       const response = await apiClient.get(API_ENDPOINTS.NEW_FEATURE.DATA);
       return response.data;
     },
   };
   ```

3. **Create Hooks File** (`hooks.ts`)
   ```typescript
   import { useQuery } from '@tanstack/react-query';
   import { newFeatureCalls } from './calls';
   
   // Query keys
   export const newFeatureKeys = {
     all: ['new-feature'] as const,
     data: () => [...newFeatureKeys.all, 'data'] as const,
   };
   
   // Hook to fetch data
   export const useNewFeatureData = () => {
     return useQuery({
       queryKey: newFeatureKeys.data(),
       queryFn: newFeatureCalls.getData,
       staleTime: 5 * 60 * 1000,
     });
   };
   ```

4. **Create Component** (`components/NewFeature.tsx`)
   ```typescript
   import { useNewFeatureData } from '../hooks';
   
   export default function NewFeature() {
     const { data, isLoading, error } = useNewFeatureData();
     
     if (isLoading) return <div>Loading...</div>;
     if (error) return <div>Error: {error.message}</div>;
     
     return (
       <div>
         {data?.map(item => (
           <div key={item.id}>{item.name}</div>
         ))}
       </div>
     );
   }
   ```

5. **Export from Index** (`index.ts`)
   ```typescript
   // Re-export hooks
   export * from './hooks';
   
   // Re-export types
   export type { NewFeatureData } from './calls';
   
   // Re-export query keys
   export { newFeatureKeys } from './hooks';
   
   // Re-export API calls
   export { newFeatureCalls } from './calls';
   
   // Re-export components
   export { default as NewFeature } from './components/NewFeature';
   ```

### **Using a Feature**

```typescript
// In any component or page
import { NewFeature, useNewFeatureData, newFeatureCalls } from '@/features/new-feature';

// Use the component
<NewFeature />

// Or use the hook directly
const { data, isLoading } = useNewFeatureData();

// Or use the API calls directly
const data = await newFeatureCalls.getData();
```

## 🔍 **Best Practices**

### **1. Naming Conventions**
- **Files**: `calls.ts`, `hooks.ts`, `index.ts`
- **Folders**: `kebab-case` (e.g., `feature-name`)
- **Components**: `PascalCase` (e.g., `NewFeature.tsx`)
- **Hooks**: `use` prefix (e.g., `useNewFeatureData`)

### **2. Import/Export Patterns**
- **Feature Imports**: `@/features/feature-name`
- **Shared Imports**: `@/shared`
- **Relative Imports**: Within feature folders

### **3. React Query Best Practices**
- Define query keys consistently
- Use appropriate stale times
- Handle loading and error states
- Implement proper cache invalidation

### **4. Error Handling**
- Use shared error utilities
- Consistent error message format
- Proper error boundaries
- User-friendly error messages

### **5. Type Safety**
- Define interfaces for all data
- Use generics for reusable components
- Avoid `any` types
- Leverage TypeScript inference

## 📚 **Examples**

See the existing features for complete examples:
- `features/auth/` - Authentication system with React Query
- `features/dashboard/` - Dashboard functionality with data fetching
- `shared/` - Common utilities and API client

## 🚀 **Getting Started**

1. **Install Dependencies**
   ```bash
   npm install @tanstack/react-query react-hot-toast
   ```

2. **Run Development Server**
   ```bash
   npm run dev
   ```

3. **Start Building Features**
   - Follow the Outspark 4-layer structure
   - Use React Query for state management
   - Maintain consistency across features

## 🔧 **Required Dependencies**

```json
{
  "@tanstack/react-query": "^5.0.0",
  "react-hot-toast": "^2.4.0",
  "axios": "^1.6.0"
}
```

## 🛠️ **Maintenance Mode**

The application includes a maintenance mode feature that allows you to display a maintenance page to all users while performing updates or maintenance.

### **How to Enable Maintenance Mode**

Set the environment variable `MAINTENANCE_MODE` or `NEXT_PUBLIC_MAINTENANCE_MODE` to `true`:

```bash
# In your .env file or environment variables
MAINTENANCE_MODE=true
# OR
NEXT_PUBLIC_MAINTENANCE_MODE=true
```

### **How It Works**

1. **Middleware Check**: The `middleware.ts` file checks for the maintenance mode environment variable on every request
2. **Automatic Redirect**: If maintenance mode is enabled, all users are automatically redirected to `/maintenance`
3. **Maintenance Page**: A beautiful, user-friendly maintenance page is displayed with:
   - Professional maintenance message
   - Animated loading indicators
   - Clear communication to users

### **Disabling Maintenance Mode**

Simply set the environment variable to `false` or remove it:

```bash
MAINTENANCE_MODE=false
# OR remove the variable entirely
```

### **Environment Variables**

| Variable | Description | Required | Default |
|----------|-------------|----------|---------|
| `MAINTENANCE_MODE` | Enable/disable maintenance mode (server-side) | No | `false` |
| `NEXT_PUBLIC_MAINTENANCE_MODE` | Enable/disable maintenance mode (client-side) | No | `false` |

**Note**: Either variable can be used. `MAINTENANCE_MODE` is checked first (server-side), then `NEXT_PUBLIC_MAINTENANCE_MODE` (client-side).

### **Heroku Configuration**

To enable maintenance mode on Heroku:

```bash
heroku config:set MAINTENANCE_MODE=true -a your-app-name
```

To disable:

```bash
heroku config:set MAINTENANCE_MODE=false -a your-app-name
```

---

**This Outspark-style architecture ensures your LawFirm application is modern, performant, and follows industry best practices! 🎯** 
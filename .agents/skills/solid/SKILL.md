---
name: solid
description: Apply the SOLID Interface Segregation Principle when designing or reviewing React component props, hook parameters, function arguments, and injected ports or repositories. Give each consumer only the data and callbacks it uses, especially when a whole model or service object is being passed.
---

# SOLID: Interface Segregation for consumers

A component, hook, or function receives only the data and callbacks it actually uses. Passing an entire model, repository, or application port into a consumer that calls one method couples it to a wider contract. The model's type can leak into UI props, and the consumer becomes harder to render, reuse, or test without that exact model.

```tsx
// ⛔ The table depends on the whole page model: filters, sort, pagination,
// side panels, and every type parameter the model carries.
type CarsTableProps = { model: ReturnType<typeof useCarsPageModel> };

// ✅ The table receives only what it renders or calls.
type CarsTableProps = {
  rows: Car[];
  loading: boolean;
  sort?: SortParam[];
  onSortChange?: (sort: SortParam[]) => void;
};

// The model stays in the component that owns it; that component picks the fields.
function CarsPage() {
  const model = useCarsPageModel();
  return (
    <CarsTable
      rows={model.rows}
      loading={model.isLoading}
      sort={model.sort}
      onSortChange={model.setSort}
    />
  );
}
```

Keep the contract cohesive, not fragmented: things that are always used together (a value and its setter, like `sort` + `onSortChange`) stay together. There is no need for a separate props type per field. The goal is "nothing the component doesn't use", not "as many tiny interfaces as possible".

Apply the same rule to hooks and functions. If a car editor port has `createCar`, `updateCar`, `deleteCar`, and `createDraftFrom`, a creation hook needs only `createCar` and its result callback:

```ts
type CreateCar = ForEditingCars['createCar'];

function useCreateCar({
  createCar,
  onSuccess,
}: {
  createCar: CreateCar;
  onSuccess: () => void;
}) {
  // The hook cannot reach the other methods on ForEditingCars.
}

useCreateCar({ createCar: editing.createCar, onSuccess: refetch });
```

The component that assembles several consumers may hold the complete port when it genuinely distributes all of its capabilities. Each child receives only its own subset. Passing a cohesive domain value, such as a car selected for editing, is also fine when the consumer needs that value as a whole; do not split it into many props just to minimize a prop count.

When passing a repository method by itself, declare the port member as a function-valued property (or explicitly `this: void`). This makes the contract safe to call without the original object as a receiver.

When reviewing, look for a prop typed as a model or a hook's return value (`ReturnType<typeof useX>`, `SomethingModel`), a hook that accepts a repository but calls only one method, a component that reads only a small fraction of an object it receives, or a type parameter that exists only because the passed model needs it. Pass the fields and callbacks the consumer uses; keep the full model at the composition boundary.

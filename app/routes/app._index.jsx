import { useEffect, useState } from "react";
import { useFetcher, useLoaderData } from "react-router";
import { useAppBridge } from "@shopify/app-bridge-react";
import { boundary } from "@shopify/shopify-app-react-router/server";
import { authenticate } from "../shopify.server";

export const loader = async ({ request }) => {
  const { admin } = await authenticate.admin(request);

  const response = await admin.graphql(`
    #graphql
    query {
  products(first: 20) {
    edges {
      node {
        id
        title
        totalInventory
        status
      }
    }
  }
}
  `);

  const responseJson = await response.json();

return {
  products: responseJson.data.products.edges,
  totalProducts: responseJson.data.products.edges.length,

  lowStockProducts: responseJson.data.products.edges.filter(
    ({ node }) => (node.totalInventory ?? 0) < 20
  ).length,

  outOfStockProducts: responseJson.data.products.edges.filter(
    ({ node }) => (node.totalInventory ?? 0) === 0
  ).length,
};
};
export const action = async ({ request }) => {
  const { admin } = await authenticate.admin(request);
  const color = ["Red", "Orange", "Yellow", "Green"][
    Math.floor(Math.random() * 4)
  ];
  const response = await admin.graphql(
    `#graphql
      mutation populateProduct($product: ProductCreateInput!) {
        productCreate(product: $product) {
          product {
            id
            title
            handle
            status
            variants(first: 10) {
              edges {
                node {
                  id
                  price
                  barcode
                  createdAt
                }
              }
            }
            demoInfo: metafield(namespace: "$app", key: "demo_info") {
              jsonValue
            }
          }
        }
      }`,
    {
      variables: {
        product: {
          title: `${color} Snowboard`,
          metafields: [
            {
              namespace: "$app",
              key: "demo_info",
              value: "Created by React Router Template",
            },
          ],
        },
      },
    },
  );
  const responseJson = await response.json();
 const product = responseJson.data.productCreate?.product;

if (!product || !product.variants?.edges?.length) {
  console.log(responseJson);
  return null;
}

const variantId = product.variants.edges[0].node.id;
  const variantResponse = await admin.graphql(
    `#graphql
    mutation shopifyReactRouterTemplateUpdateVariant($productId: ID!, $variants: [ProductVariantsBulkInput!]!) {
      productVariantsBulkUpdate(productId: $productId, variants: $variants) {
        productVariants {
          id
          price
          barcode
          createdAt
        }
      }
    }`,
    {
      variables: {
        productId: product.id,
        variants: [{ id: variantId, price: "100.00" }],
      },
    },
  );
  const variantResponseJson = await variantResponse.json();
  const metaobjectResponse = await admin.graphql(
    `#graphql
    mutation shopifyReactRouterTemplateUpsertMetaobject($handle: MetaobjectHandleInput!, $metaobject: MetaobjectUpsertInput!) {
      metaobjectUpsert(handle: $handle, metaobject: $metaobject) {
        metaobject {
          id
          handle
          title: field(key: "title") {
            jsonValue
          }
          description: field(key: "description") {
            jsonValue
          }
        }
        userErrors {
          field
          message
        }
      }
    }`,
    {
      variables: {
        handle: {
          type: "$app:example",
          handle: "demo-entry",
        },
        metaobject: {
          fields: [
            { key: "title", value: "Demo Entry" },
            {
              key: "description",
              value:
                "This metaobject was created by the Shopify app template to demonstrate the metaobject API.",
            },
          ],
        },
      },
    },
  );
  const metaobjectResponseJson = await metaobjectResponse.json();

  return {
    product: responseJson.data.productCreate.product,
    variant: variantResponseJson.data.productVariantsBulkUpdate.productVariants,
    metaobject: metaobjectResponseJson.data.metaobjectUpsert.metaobject,
  };
};

export default function Index() {
  const {
    products,
    totalProducts,
    lowStockProducts,
    outOfStockProducts,
  } = useLoaderData();
const inventoryHealth = Math.round(
  ((totalProducts - lowStockProducts) / totalProducts) * 100
);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [showLowStockOnly, setShowLowStockOnly] = useState(false);
  const fetcher = useFetcher();
  const shopify = useAppBridge();
  const isLoading =
    ["loading", "submitting"].includes(fetcher.state) &&
    fetcher.formMethod === "POST";

  useEffect(() => {
  if (fetcher.data?.product?.id) {
    shopify.toast.show("Product created");
  }
}, [fetcher.data?.product?.id, shopify]);

const filteredProducts = products.filter(({ node }) => {
  const matchesSearch = node.title
    .toLowerCase()
    .includes(searchTerm.toLowerCase());

  const matchesStatus =
    statusFilter === "ALL" || node.status === statusFilter;

  const matchesLowStock =
    !showLowStockOnly || (node.totalInventory ?? 0) < 20;

  return matchesSearch && matchesStatus && matchesLowStock;
});

const generateProduct = () =>
  fetcher.submit({}, { method: "POST" });

  return (
    <s-page heading="Shopify app template">
      <s-button slot="primary-action" onClick={generateProduct}>
        Generate a product
      </s-button>

      <s-section heading="Congrats on creating a new Shopify app 🎉">
        <s-paragraph>
          This embedded app template uses{" "}
          <s-link
            href="https://shopify.dev/docs/apps/tools/app-bridge"
            target="_blank"
          >
            App Bridge
          </s-link>{" "}
          interface examples like an{" "}
          <s-link href="/app/additional">additional page in the app nav</s-link>
          , as well as an{" "}
          <s-link
            href="https://shopify.dev/docs/api/admin-graphql"
            target="_blank"
          >
            Admin GraphQL
          </s-link>{" "}
          mutation demo, to provide a starting point for app development.
        </s-paragraph>
      </s-section>
      <s-section heading="Get started with products">
        <s-paragraph>
          Generate a product with GraphQL and get the JSON output for that
          product. Learn more about the{" "}
          <s-link
            href="https://shopify.dev/docs/api/admin-graphql/latest/mutations/productCreate"
            target="_blank"
          >
            productCreate
          </s-link>{" "}
          mutation in our API references. Includes a product{" "}
          <s-link
            href="https://shopify.dev/docs/apps/build/custom-data/metafields"
            target="_blank"
          >
            metafield
          </s-link>{" "}
          and{" "}
          <s-link
            href="https://shopify.dev/docs/apps/build/custom-data/metaobjects"
            target="_blank"
          >
            metaobject
          </s-link>
          .
        </s-paragraph>
        <s-stack direction="inline" gap="base">
          <s-button
            onClick={generateProduct}
            {...(isLoading ? { loading: true } : {})}
          >
            Generate a product
          </s-button>
          {fetcher.data?.product && (
            <s-button
              onClick={() => {
                shopify.intents.invoke?.("edit:shopify/Product", {
                  value: fetcher.data?.product?.id,
                });
              }}
              target="_blank"
              variant="tertiary"
            >
              Edit product
            </s-button>
          )}
        </s-stack>
        {fetcher.data?.product && (
          <s-section heading="productCreate mutation">
            <s-stack direction="block" gap="base">
              <s-box
                padding="base"
                borderWidth="base"
                borderRadius="base"
                background="subdued"
              >
                <pre style={{ margin: 0 }}>
                  <code>{JSON.stringify(fetcher.data.product, null, 2)}</code>
                </pre>
              </s-box>

              <s-heading>productVariantsBulkUpdate mutation</s-heading>
              <s-box
                padding="base"
                borderWidth="base"
                borderRadius="base"
                background="subdued"
              >
                <pre style={{ margin: 0 }}>
                  <code>{JSON.stringify(fetcher.data.variant, null, 2)}</code>
                </pre>
              </s-box>

              <s-heading>metaobjectUpsert mutation</s-heading>
              <s-box
                padding="base"
                borderWidth="base"
                borderRadius="base"
                background="subdued"
              >
                <pre style={{ margin: 0 }}>
                  <code>
                    {JSON.stringify(fetcher.data.metaobject, null, 2)}
                  </code>
                </pre>
              </s-box>
            </s-stack>
          </s-section>
        )}
      </s-section>
      <div
  style={{
flexWrap: "wrap",
    gap: "20px",
    marginBottom: "20px",
  }}
>
  <div
    style={{
      border: "1px solid #ddd",
      padding: "15px",
      borderRadius: "8px",
      minWidth: "180px",
    }}
  >
    <h3>Total Products</h3>
    <strong>{totalProducts}</strong>
  </div>

  <div
    style={{
      border: "1px solid #ddd",
      padding: "15px",
      borderRadius: "8px",
      minWidth: "180px",
    }}
  >
    <h3>Low Stock</h3>
    <strong>{lowStockProducts}</strong>
  </div>

  <div
    style={{
      border: "1px solid #ddd",
      padding: "15px",
      borderRadius: "8px",
      minWidth: "180px",
    }}
  >
    <h3>Out Of Stock</h3>
    <strong>{outOfStockProducts}</strong>
  </div>
  <div
  style={{
    border: "1px solid #ddd",
    padding: "15px",
    borderRadius: "8px",
    minWidth: "180px",
  }}
>
  <h3>Inventory Health</h3>

  <strong>
    {inventoryHealth}%
  </strong>

  <div style={{ marginTop: "10px" }}>
    {inventoryHealth >= 80
      ? "🟢 Healthy"
      : inventoryHealth >= 50
      ? "🟡 Warning"
      : "🔴 Critical"}
  </div>
</div>
</div>
<div style={{ marginBottom: "20px" }}>
  <input
    type="text"
    placeholder="Search products..."
    value={searchTerm}
    onChange={(e) => setSearchTerm(e.target.value)}
    style={{
      width: "100%",
      padding: "12px",
      borderRadius: "8px",
      border: "1px solid #ccc",
      fontSize: "16px",
    }}
  />
</div><div style={{ marginBottom: "20px" }}>
  <select
    value={statusFilter}
    onChange={(e) => setStatusFilter(e.target.value)}
    style={{
      width: "100%",
      padding: "12px",
      borderRadius: "8px",
      border: "1px solid #ccc",
      marginTop: "10px",
    }}
  >
    <option value="ALL">All Products</option>
    <option value="ACTIVE">Active</option>
    <option value="DRAFT">Draft</option>
    <option value="ARCHIVED">Archived</option>
  </select>
</div><div style={{ marginBottom: "20px" }}>
  <label style={{ cursor: "pointer" }}>
    <input
      type="checkbox"
      checked={showLowStockOnly}
      onChange={(e) => setShowLowStockOnly(e.target.checked)}
      style={{ marginRight: "8px" }}
    />
    Show only Low Stock Products
  </label>
</div>
  <s-section heading="Inventory Monitor">
  <s-stack direction="block" gap="base">
    {filteredProducts.map(({ node }) => (
      <s-box
        key={node.id}
        padding="base"
        borderWidth="base"
        borderRadius="base"
      >
        <s-text>
          <strong>{node.title}</strong>
        </s-text>

       <div
  style={{
    marginTop: "8px",
    color:
      (node.totalInventory ?? 0) === 0
        ? "red"
        : (node.totalInventory ?? 0) < 20
        ? "orange"
        : "green",
    fontWeight: "bold",
  }}
>
  Inventory: {node.totalInventory ?? 0}
</div>

<div
  style={{
    color:
      node.status === "ACTIVE"
        ? "green"
        : node.status === "DRAFT"
        ? "orange"
        : "gray",
    fontWeight: "bold",
  }}
>
  Status: {node.status}
</div>

{node.totalInventory < 20 && (
  <div style={{ color: "red", fontWeight: "bold" }}>
    ⚠ Low Stock
  </div>
)}
      </s-box>
    ))}
  </s-stack>
</s-section>
      <s-section slot="aside" heading="App template specs">
        <s-paragraph>
          <s-text>Framework: </s-text>
          <s-link href="https://reactrouter.com/" target="_blank">
            React Router
          </s-link>
        </s-paragraph>
        <s-paragraph>
          <s-text>Interface: </s-text>
          <s-link
            href="https://shopify.dev/docs/api/app-home/using-polaris-components"
            target="_blank"
          >
            Polaris web components
          </s-link>
        </s-paragraph>
        <s-paragraph>
          <s-text>API: </s-text>
          <s-link
            href="https://shopify.dev/docs/api/admin-graphql"
            target="_blank"
          >
            GraphQL
          </s-link>
        </s-paragraph>
        <s-paragraph>
          <s-text>Custom data: </s-text>
          <s-link
            href="https://shopify.dev/docs/apps/build/custom-data"
            target="_blank"
          >
            Metafields &amp; metaobjects
          </s-link>
        </s-paragraph>
        <s-paragraph>
          <s-text>Database: </s-text>
          <s-link href="https://www.prisma.io/" target="_blank">
            Prisma
          </s-link>
        </s-paragraph>
      </s-section>

      <s-section slot="aside" heading="Next steps">
        <s-unordered-list>
          <s-list-item>
            Build an{" "}
            <s-link
              href="https://shopify.dev/docs/apps/getting-started/build-app-example"
              target="_blank"
            >
              example app
            </s-link>
          </s-list-item>
          <s-list-item>
            Explore Shopify&apos;s API with{" "}
            <s-link
              href="https://shopify.dev/docs/apps/tools/graphiql-admin-api"
              target="_blank"
            >
              GraphiQL
            </s-link>
          </s-list-item>
        </s-unordered-list>
      </s-section>
    </s-page>
  );
}

export const headers = (headersArgs) => {
  return boundary.headers(headersArgs);
};

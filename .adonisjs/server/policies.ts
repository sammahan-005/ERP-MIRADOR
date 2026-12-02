export const policies = {
  OpportunityPolicy: () => import('#policies/opportunity_policy'),
  PartyPolicy: () => import('#policies/party_policy'),
  PurchaseDocumentPolicy: () => import('#policies/purchase_document_policy'),
  SalesDocumentPolicy: () => import('#policies/sales_document_policy'),
}


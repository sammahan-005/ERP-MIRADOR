export const policies = {
  OpportunityPolicy: () => import('#policies/opportunity_policy'),
  PartyPolicy: () => import('#policies/party_policy'),
  SalesDocumentPolicy: () => import('#policies/sales_document_policy'),
}


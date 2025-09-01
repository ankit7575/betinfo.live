import React from 'react';
import Layout from "../components/dashboard/layouts/layout"; // Import your Layout component
import OfferTemplates from "../components/dashboard/pages/keys-coins/OfferTemplates";

const ViewCoinsOffer = () => {
 
  return (
  <>
    <Layout userRole="admin">
      <div className="container-fluid">
        <div className="row">
          <div className="col-lg-12">
          <OfferTemplates/>
          </div>
        </div>
      </div>
    </Layout>
  </>
  );
};

export default ViewCoinsOffer;


import React from 'react';
import Layout from "../components/dashboard/layouts/layout"; // Import your Layout component
import ViewVideo from "../components/dashboard/pages/video/viewvideo";
const ViewVideopage = () => {
 
  return (
  <>
    <Layout userRole="admin">
      <div className="container-fluid">
        <div className="row">
          <div className="col-lg-12">
          <ViewVideo/>
          </div>
        </div>
      </div>
    </Layout>
  </>
  );
};

export default ViewVideopage;


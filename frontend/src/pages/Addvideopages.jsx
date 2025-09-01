import React from 'react';
import Layout from "../components/dashboard/layouts/layout"; // Import your Layout component
import Addvideo from "../components/dashboard/pages/video/addvideo"
const Addvideopage = () => {
 
  return (
  <>
    <Layout userRole="admin">
      <div className="container-fluid">
        <div className="row">
          <div className="col-lg-12">
          <Addvideo/>
          </div>
        </div>
      </div>
    </Layout>
  </>
  );
};

export default Addvideopage;


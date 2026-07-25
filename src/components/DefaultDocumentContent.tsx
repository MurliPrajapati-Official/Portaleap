export function DefaultDocumentContent({ title }: { title?: string }) {
  const docTitleLower = (title || '').toLowerCase();
  
  let fallbackTitle = "Master Service Agreement";
  let fallbackContent = (
    <>
      <p style={{ marginBottom: '20px' }}>This Master Service Agreement ("Agreement") is entered into by and between the service provider ("Provider") and the client ("Client"), collectively referred to as the "Parties."</p>
      <h3 style={{ marginTop: '20px', marginBottom: '10px', fontSize: '16px', fontWeight: 'bold' }}>1. Services Provided</h3>
      <p style={{ marginBottom: '20px' }}>The Provider agrees to deliver the professional services as outlined in the statements of work or proposals mutually agreed upon by both Parties.</p>
      <h3 style={{ marginTop: '20px', marginBottom: '10px', fontSize: '16px', fontWeight: 'bold' }}>2. Payment & Terms</h3>
      <p style={{ marginBottom: '20px' }}>The Client shall pay the Provider the fees specified in the respective statements of work. Payments are due upon receipt of the invoice unless otherwise stated.</p>
      <h3 style={{ marginTop: '20px', marginBottom: '10px', fontSize: '16px', fontWeight: 'bold' }}>3. Confidentiality</h3>
      <p style={{ marginBottom: '40px' }}>Both Parties agree to maintain the confidentiality of any proprietary information shared during the course of this engagement and shall not disclose such information to any third parties without prior written consent.</p>
    </>
  );

  if (docTitleLower.includes('nda') || docTitleLower.includes('non-disclosure')) {
    fallbackTitle = "Non-Disclosure Agreement (NDA)";
    fallbackContent = (
      <>
        <p style={{ marginBottom: '20px' }}>This Non-Disclosure Agreement ("Agreement") is entered into by the Parties to prevent the unauthorized disclosure of Confidential Information.</p>
        <h3 style={{ marginTop: '20px', marginBottom: '10px', fontSize: '16px', fontWeight: 'bold' }}>1. Definition of Confidential Information</h3>
        <p style={{ marginBottom: '20px' }}>"Confidential Information" shall include all information or material that has or could have commercial value or other utility in the business in which Disclosing Party is engaged.</p>
        <h3 style={{ marginTop: '20px', marginBottom: '10px', fontSize: '16px', fontWeight: 'bold' }}>2. Obligations of Receiving Party</h3>
        <p style={{ marginBottom: '20px' }}>Receiving Party shall hold and maintain the Confidential Information in strictest confidence for the sole and exclusive benefit of the Disclosing Party.</p>
        <h3 style={{ marginTop: '20px', marginBottom: '10px', fontSize: '16px', fontWeight: 'bold' }}>3. Time Periods</h3>
        <p style={{ marginBottom: '40px' }}>The nondisclosure provisions of this Agreement shall survive the termination of this Agreement and Receiving Party's duty to hold Confidential Information in confidence shall remain in effect until the Confidential Information no longer qualifies as a trade secret.</p>
      </>
    );
  } else if (docTitleLower.includes('influencer') || docTitleLower.includes('partnership')) {
    fallbackTitle = "Influencer Partnership Contract";
    fallbackContent = (
      <>
        <p style={{ marginBottom: '20px' }}>This Influencer Partnership Contract ("Agreement") is entered into to outline the terms of the social media partnership.</p>
        <h3 style={{ marginTop: '20px', marginBottom: '10px', fontSize: '16px', fontWeight: 'bold' }}>1. Deliverables</h3>
        <p style={{ marginBottom: '20px' }}>The Influencer agrees to create and publish original content as agreed upon in the Campaign Brief.</p>
        <h3 style={{ marginTop: '20px', marginBottom: '10px', fontSize: '16px', fontWeight: 'bold' }}>2. Compensation</h3>
        <p style={{ marginBottom: '20px' }}>The Brand agrees to compensate the Influencer according to the payment schedule and terms outlined herein.</p>
        <h3 style={{ marginTop: '20px', marginBottom: '10px', fontSize: '16px', fontWeight: 'bold' }}>3. Content Usage Rights</h3>
        <p style={{ marginBottom: '40px' }}>The Influencer grants the Brand a license to use, reproduce, and distribute the content for marketing purposes during the term of this agreement.</p>
      </>
    );
  } else if (docTitleLower.includes('consulting') || docTitleLower.includes('advisory') || docTitleLower.includes('retainer')) {
    fallbackTitle = "Strategic Consulting Retainer";
    fallbackContent = (
      <>
        <p style={{ marginBottom: '20px' }}>This Strategic Consulting Retainer ("Agreement") establishes the terms for ongoing advisory services.</p>
        <h3 style={{ marginTop: '20px', marginBottom: '10px', fontSize: '16px', fontWeight: 'bold' }}>1. Scope of Services</h3>
        <p style={{ marginBottom: '20px' }}>The Consultant agrees to provide strategic advice, industry insights, and executive guidance as requested by the Client.</p>
        <h3 style={{ marginTop: '20px', marginBottom: '10px', fontSize: '16px', fontWeight: 'bold' }}>2. Retainer Fee & Schedule</h3>
        <p style={{ marginBottom: '20px' }}>The Client agrees to pay the Consultant a fixed monthly retainer fee in exchange for the availability and services described.</p>
        <h3 style={{ marginTop: '20px', marginBottom: '10px', fontSize: '16px', fontWeight: 'bold' }}>3. Intellectual Property</h3>
        <p style={{ marginBottom: '40px' }}>All deliverables, reports, and strategies developed under this agreement shall become the sole property of the Client upon full payment.</p>
      </>
    );
  }

  return (
    <div style={{ padding: '60px 40px', color: '#111', fontFamily: 'serif', lineHeight: '1.6', textAlign: 'left' }}>
      <h2 style={{ textAlign: 'center', marginBottom: '30px', fontWeight: 'bold' }}>{fallbackTitle}</h2>
      {fallbackContent}
      <hr style={{ border: 'none', borderTop: '1px solid #eaeaea', marginBottom: '40px' }} />
      <p style={{ fontWeight: 'bold' }}>IN WITNESS WHEREOF, the Parties have executed this Agreement as of the date of the final signature below.</p>
    </div>
  );
}

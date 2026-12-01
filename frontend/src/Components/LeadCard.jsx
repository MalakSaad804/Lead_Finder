
function LeadCard({ lead }) {
  return (
    <div>
      <h3>{lead.name}</h3>

      <p>Country: {lead.country}</p>

      <p>City: {lead.city}</p>

      <p>Business Niche: {lead.niche}</p>

      <hr />
    </div>
  );
}

export default LeadCard;

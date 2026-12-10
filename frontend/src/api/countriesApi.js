
import axios from "axios";

const countriesApi = axios.create({
  baseURL: "https://countriesnow.space/api/v0.1",
});

export default countriesApi;

import { collectArianCatalog } from '../actions';

export async function POST(request) {
  const formData = await request.formData();
  return collectArianCatalog(formData);
}
